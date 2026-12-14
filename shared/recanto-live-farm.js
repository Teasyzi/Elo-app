import { RECANTO_CROPS, RECANTO_ENERGY_COST, RECANTO_FIELD, recantoCropProgress, recantoOrderDay } from './recanto.js';
import { RECANTO_ADUBO, cellInRects, unlockedFieldRects } from './recanto-farm.js';
import { RECANTO_LUCKY, RECANTO_SPRINKLER, doubleChance, soilBoost } from './recanto-perks.js';
import { RECANTO_CARE_BOOST } from './recanto-visits.js';
import { toolCells, toolNow } from './recanto-tools.js';
import {
    RECANTO_ANIMALS, RECANTO_ANIMAL_AREAS, RECANTO_ANIMAL_HEARTS_MAX, RECANTO_FEED, RECANTO_GOLD_CHANCE_PER_HEART,
    animalHearts, animalProgress, productInfo
} from './recanto-animals.js';
import { applyLiveEdit, cleanLiveEdit } from './recanto-live-edit.js';
import { RECANTO_MACHINES, RECANTO_WORKSHOP, machinePlan, machineProgress } from './recanto-machines.js';

export const LIVE_FARM_FIELDS = ['coins', 'inv', 'tiles', 'stats', 'field', 'plots', 'furn', 'builds',
    'animals', 'tools', 'machines', 'garden', 'gear', 'perks', 'mail', 'notes'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const copy = value => structuredClone(value);
const isRecord = value => value && typeof value === 'object' && !Array.isArray(value);
const byId = (catalog, id) => Object.hasOwn(catalog, id) ? catalog[id] : null;
const count = (farm, key) => Math.max(0, Number(farm.inv[key]) || 0);
const add = (farm, key, amount) => {
    const next = count(farm, key) + amount;
    if (next > 0) farm.inv[key] = next;
    else delete farm.inv[key];
};
const cropOf = key => typeof key === 'string' && key.startsWith('crop:') ? byId(RECANTO_CROPS, key.slice(5)) : null;

export function takeLiveFarm(farm) {
    return copy(Object.fromEntries(LIVE_FARM_FIELDS.filter(key => Object.hasOwn(farm, key)).map(key => [key, farm[key]])));
}

export function diffLiveFarm(before, next) {
    const patch = {};
    for (const key of LIVE_FARM_FIELDS) {
        if (same(before[key], next[key])) continue;
        if (key === 'tiles' || key === 'inv') {
            const from = before[key] || {}, to = next[key] || {};
            patch[key] = Object.fromEntries([...new Set([...Object.keys(from), ...Object.keys(to)])]
                .filter(id => !same(from[id], to[id])).map(id => [id, to[id] ?? null]));
        } else patch[key] = next[key] ?? null;
    }
    return patch;
}

export function mergeLiveFarm(farm, patch, complete) {
    const merged = { ...farm };
    for (const key of LIVE_FARM_FIELDS) {
        if (!Object.hasOwn(patch, key)) {
            if (complete) delete merged[key];
            continue;
        }
        const value = patch[key];
        if (value === null) { delete merged[key]; continue; }
        if (!complete && (key === 'tiles' || key === 'inv') && isRecord(value)) {
            const entries = new Map(Object.entries(farm[key] || {}));
            for (const [id, item] of Object.entries(value)) {
                if (item === null) entries.delete(id);
                else entries.set(id, item);
            }
            merged[key] = Object.fromEntries(entries);
        } else merged[key] = copy(value);
    }
    return merged;
}

const TILE_KEY = /^\d{1,2},\d{1,2}$/;
export const liveTileProof = tile => tile ? [tile.c || '', tile.w ? 1 : 0, tile.f || 0, tile.h || 0, tile.s || 0].join('|') : '-';
const CELL_TYPES = new Set(['till', 'plant', 'water', 'fertilize', 'harvest', 'sprinkler-place', 'sprinkler-store']);
const ANIMAL_TYPES = new Set(['feed', 'pet', 'collect']);
const MACHINE_TYPES = new Set(['start-machine', 'collect-machine']);

export function cleanFarmCommand(cmd) {
    if (!isRecord(cmd) || typeof cmd.kind !== 'string') return null;
    const { kind, item, target, before } = cmd;
    if (['purchase', 'estate', 'decorate', 'equipment'].includes(kind)) return cleanLiveEdit(cmd);
    const next = { kind };
    if (item != null) {
        if (typeof item !== 'string' || !/^[a-z]+:[a-z_]+$/.test(item)) return null;
        next.item = item;
    }
    if (CELL_TYPES.has(kind)) {
        if (typeof target !== 'string' || !TILE_KEY.test(target) || !Array.isArray(before) || before.length < 1 || before.length > 9) return null;
        if (!before.every(pair => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' && TILE_KEY.test(pair[0])
            && typeof pair[1] === 'string' && pair[1].length <= 40)) return null;
        if (new Set(before.map(pair => pair[0])).size !== before.length || before[0][0] !== target) return null;
        return { ...next, target, before };
    }
    if (ANIMAL_TYPES.has(kind) || MACHINE_TYPES.has(kind)) {
        if (typeof target !== 'string' || target.length < 1 || target.length > 20 || !Number.isSafeInteger(before) || before < 0) return null;
        return { ...next, target, before };
    }
    return kind === 'eat' || kind === 'sell' ? next : null;
}

const atMost = (p, x, z, distance) => p?.area === 'outside' && Math.hypot(p.x - x, p.z - z) <= distance;

function fieldCommand(farm, command, position, now, speed, random) {
    const { kind, before, item, target } = command;
    const [i, j] = target.split(',').map(Number);
    if (!atMost(position, i + RECANTO_FIELD.x0, j + RECANTO_FIELD.z0, 2.4)) return null;
    const tool = { till: 'hoe', plant: 'seeder', water: 'can', harvest: 'sickle' }[kind];
    const reach = tool ? toolNow(farm, tool) : { area: 'one' };
    const dx = Math.sin(position.yaw), dz = Math.cos(position.yaw);
    const area = new Set(toolCells(reach.area, i, j, dx, dz).map(cell => cell.i + ',' + cell.j));
    const rects = unlockedFieldRects(farm), progress = [];
    const next = [];
    let energy = 0, water = 0;
    const seed = kind === 'plant' && item?.startsWith('seed:') && byId(RECANTO_CROPS, item.slice(5));
    const dose = kind === 'fertilize' && [RECANTO_ADUBO.key, RECANTO_LUCKY.key].includes(item);

    if (kind === 'plant' && (!seed || count(farm, item) < before.length)) return null;
    if (kind === 'fertilize' && (!dose || count(farm, item) < before.length)) return null;
    for (const [key, previous] of before) {
        const [a, b] = key.split(',').map(Number);
        const tile = farm.tiles[key];
        if (!area.has(key) || !cellInRects(rects, a, b) || liveTileProof(tile) !== previous) return null;
        if (kind === 'sprinkler-place' && !tile?.c && !tile?.s && count(farm, RECANTO_SPRINKLER.key)) {
            next.push([key, { c: '', w: 0, s: 1, d: 0, n: 0 }]);
        } else if (kind === 'sprinkler-store' && tile?.s) {
            next.push([key, { c: '', w: 0 }]);
        } else if (kind === 'till' && !tile) next.push([key, { c: '', w: 0 }]);
        else if (kind === 'plant' && tile && !tile.c && !tile.s) next.push([key, { c: seed.id, w: 0 }]);
        else if (kind === 'water' && tile?.c && !tile.w && !tile.s) next.push([key, { ...tile, w: now, h: 1 }]);
        else {
            if (!tile?.c || !tile.w || tile.s) return null;
            const growth = speed * (tile.f === 1 ? RECANTO_ADUBO.boost : 1) * (tile.h ? RECANTO_CARE_BOOST : 1) * soilBoost(farm);
            const crop = byId(RECANTO_CROPS, tile.c);
            const ripe = crop && recantoCropProgress(crop, tile.w, now + 3000, growth) >= 1;
            if (kind === 'fertilize' && !ripe && !tile.f) next.push([key, { ...tile, f: item === RECANTO_LUCKY.key ? 2 : 1 }]);
            else if (kind === 'harvest' && ripe) next.push([key, { c: '', w: 0 }, tile]);
            else return null;
        }
    }
    for (const [key, value, harvested] of next) {
        farm.tiles[key] = value;
        if (harvested) {
            const amount = random() < doubleChance(farm, harvested) ? 2 : 1;
            add(farm, 'crop:' + harvested.c, amount);
            farm.stats.harvested += amount;
            progress.push(['harvest', harvested.c, amount]);
        }
    }
    if (kind === 'plant' || kind === 'fertilize') add(farm, item, -next.length);
    if (kind === 'sprinkler-place') add(farm, RECANTO_SPRINKLER.key, -1);
    if (kind === 'sprinkler-store') add(farm, RECANTO_SPRINKLER.key, 1);
    if (kind === 'till') energy = -Math.round(reach.cost * next.length * 10) / 10;
    if (kind === 'water') { water = -next.length; energy = -next.length * RECANTO_ENERGY_COST.water; }
    if (kind === 'water' || kind === 'till') progress.push([kind, '', next.length]);
    return { energy, water, progress };
}

function animalCommand(farm, { kind, target, before }, position, now, speed, random) {
    const animal = farm.animals.find(value => value.n === target);
    const def = byId(RECANTO_ANIMALS, animal?.s);
    if (!def || animal.f !== before || position?.area !== 'outside') return false;
    // Os dois clientes animam os bichos localmente até a sincronização das posições.
    const area = RECANTO_ANIMAL_AREAS[def.home], { x, z } = position;
    if (x < area.x0 - 2 || x > area.x1 + 2 || z < area.z0 - 2 || z > area.z1 + 2) return false;
    const day = recantoOrderDay(now), hearts = animalHearts(animal, day), progress = animalProgress(animal, now, speed);
    if (kind === 'collect' && progress >= 1) {
        const gold = random() < hearts * RECANTO_GOLD_CHANCE_PER_HEART;
        add(farm, 'prod:' + def.product + (gold ? '_gold' : ''), 1);
        animal.f = 0;
    } else if (kind === 'feed' && progress < 0 && count(farm, RECANTO_FEED.key) >= def.feed) {
        add(farm, RECANTO_FEED.key, -def.feed);
        animal.f = now;
    } else if (kind === 'pet' && progress >= 0 && progress < 1 && animal.p !== day) {
        animal.p = day;
        animal.h = Math.min(RECANTO_ANIMAL_HEARTS_MAX, hearts + 1);
    } else return false;
    return true;
}

function machineCommand(farm, { kind, target, before, item }, position, now, speed) {
    const def = byId(RECANTO_MACHINES, target);
    const machine = farm.machines[target];
    if (!def || (!machine && !def.building) || (def.building && !farm.builds.includes(def.building))) return false;
    const at = def.building ? RECANTO_WORKSHOP.moinho : RECANTO_WORKSHOP.slots[target];
    if (!atMost(position, at.x, at.z, 2.1) || before !== (machine?.s || 0)) return false;
    const progress = machineProgress(machine, def, now, speed);
    if (kind === 'collect-machine' && progress >= 1) {
        add(farm, def.out, (machine.n - machine.g) * def.outN);
        if (machine.g) add(farm, def.out + '_gold', machine.g * def.outN);
        farm.machines[target] = { n: 0, g: 0, s: 0 };
    } else if (kind === 'start-machine' && progress < 0) {
        const cropInput = def.input === 'crop:*';
        const input = cropInput ? item : def.input;
        if (cropInput && !cropOf(input)) return false;
        const plan = machinePlan(def, count(farm, input), cropInput ? 0 : count(farm, input + '_gold'));
        if (!plan.total) return false;
        add(farm, input, -plan.normal * def.per);
        if (plan.gold) add(farm, input + '_gold', -plan.gold * def.per);
        farm.machines[target] = { n: plan.total, g: plan.gold, s: now, ...(cropInput ? { k: input } : {}) };
    } else return false;
    return true;
}

export function resolveLiveFarmCommand(farm, command, position, { now = Date.now(), gameNow = now, speed = 1, random = Math.random, validateDecor, validatePlan } = {}) {
    command = cleanFarmCommand(command);
    if (!command || !position) return null;
    const next = takeLiveFarm(farm);
    let result = { energy: 0, water: 0, progress: [] };
    if (CELL_TYPES.has(command.kind)) {
        result = fieldCommand(next, command, position, now, speed, random);
        if (!result) return null;
    } else if (ANIMAL_TYPES.has(command.kind)) {
        if (!animalCommand(next, command, position, now, speed, random)) return null;
    } else if (MACHINE_TYPES.has(command.kind)) {
        if (!machineCommand(next, command, position, now, speed)) return null;
    } else if (['purchase', 'estate', 'decorate', 'equipment'].includes(command.kind)) {
        if (!applyLiveEdit(next, command, position, { now, gameNow, random, speed, validateDecor, validatePlan })) return null;
    } else if (command.kind === 'eat') {
        const { item } = command;
        const food = cropOf(item) || (item?.startsWith('prod:') && productInfo(item));
        if (!food?.energy || !count(next, item)) return null;
        add(next, item, -1);
        result.energy = food.energy;
        if (item.startsWith('crop:')) result.progress.push(['eat', '', 1]);
    } else {
        if (!atMost(position, 10.8, 2, 2.1)) return null;
        let proceeds = 0, quantity = 0;
        for (const [item, amount] of Object.entries(next.inv)) {
            const unitPrice = cropOf(item)?.sellPrice ?? (item.startsWith('prod:') ? productInfo(item)?.sellPrice : 0);
            if (!unitPrice || !amount) continue;
            proceeds += unitPrice * amount;
            quantity += amount;
            delete next.inv[item];
        }
        if (!quantity) return null;
        next.coins += proceeds;
        next.stats.earned += proceeds;
        result.progress.push(['sell', '', quantity]);
    }
    return { ...result, patch: diffLiveFarm(farm, next) };
}
