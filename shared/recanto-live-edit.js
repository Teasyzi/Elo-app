import { RECANTO_CROPS, recantoOrderDay, recantoSeasonIndex } from './recanto.js';
import { FIELD_LEVEL_PRICES, RECANTO_ADUBO, RECANTO_BUILDINGS, RECANTO_PLOTS, plotSize } from './recanto-farm.js';
import {
    RECANTO_GREENHOUSE, RECANTO_LUCKY, RECANTO_ORCHARD_SIGN, RECANTO_PERKS, RECANTO_SPRINKLER,
    RECANTO_SURPRISE, RECANTO_TREE, RECANTO_TREES, greenhouseSeedsLeft, hasGreenhouse, perkLevel, perkNextPrice, surpriseSeed, treeOf, treeProgress
} from './recanto-perks.js';
import { RECANTO_ANIMALS, RECANTO_ANIMAL_AREAS, RECANTO_FEED, animalNameTaken, cleanAnimalName } from './recanto-animals.js';
import { RECANTO_GARDEN_DECOR, GARDEN_MAX_ITEMS } from './recanto-garden.js';
import { HOUSE_MAX_ITEMS, RECANTO_FURNITURE, RECANTO_HOUSES, housesHaveWardrobe, newHouseOnPlot } from './recanto-house.js';
import { cleanDye } from './recanto-house-dyes.js';
import { RECANTO_TOOLS, toolLevel } from './recanto-tools.js';
import { RECANTO_MACHINES, RECANTO_WORKSHOP } from './recanto-machines.js';

const known = (list, key) => Object.hasOwn(list, key) ? list[key] : null;
const shop = { x: -7.6, z: 6.4 };
const fieldSign = { x: 0.9, z: 8.4 };
const near = (person, at, distance = 2.1) => person.area === 'outside' && Math.hypot(person.x - at.x, person.z - at.z) <= distance;
const lotSign = lot => ({ x: (lot.x0 + lot.x1) / 2 + 2.2, z: lot.front === 'north' ? lot.z0 - 0.6 : lot.z1 + 0.6 });
const supplied = { adubo: RECANTO_ADUBO, lucky: RECANTO_LUCKY, sprinkler: RECANTO_SPRINKLER, feed: RECANTO_FEED };
const ALL_EDITS = new Set(['purchase', 'estate', 'decorate', 'equipment']);
const idValue = value => typeof value === 'string' && /^[a-z0-9_]{1,35}$/.test(value);
export const furnitureProof = item => item ? [item.i, item.x, item.z, item.r, item.c || null].map(value => JSON.stringify(value)).join(':') : '';

export function cleanLiveEdit(raw) {
    if (!ALL_EDITS.has(raw?.kind) || !idValue(raw.action)) return null;
    const { kind, action } = raw;
    const out = { kind, action };
    for (const key of ['target', 'plot', 'model']) {
        if (idValue(raw[key])) out[key] = raw[key];
    }
    if (Number.isInteger(raw.amount) && raw.amount > 0 && raw.amount <= (action === 'feed' ? 50 : 10)) out.amount = raw.amount;
    if (Number.isInteger(raw.level) && raw.level >= 0 && raw.level <= 6) out.level = raw.level;
    if (Number.isInteger(raw.index) && raw.index >= -1 && raw.index < 100) out.index = raw.index;
    if (typeof raw.before === 'string' && raw.before.length <= (action === 'plan' ? 4096 : 150)) out.before = raw.before;
    if (typeof raw.name === 'string') out.name = cleanAnimalName(raw.name);
    if (action === 'plan' && raw.plan && typeof raw.plan === 'object' && !Array.isArray(raw.plan)
        && JSON.stringify(raw.plan).length <= 4096) out.plan = raw.plan;
    const item = raw.furniture;
    if (item && idValue(item.i) && Number.isInteger(item.x) && Math.abs(item.x) <= 46
        && Number.isInteger(item.z) && Math.abs(item.z) <= 46 && Number.isInteger(item.r) && item.r >= 0 && item.r <= 3) {
        const color = cleanDye(item.i, item.c);
        out.furniture = { i: item.i, x: item.x, z: item.z, r: item.r, ...(color ? { c: color } : {}) };
    }
    return out;
}

function pay(farm, amount) {
    if (!Number.isFinite(amount) || amount < 0 || farm.coins < amount) return false;
    farm.coins -= amount;
    return true;
}

function changeStock(stock, item, amount) {
    const next = (stock[item] || 0) + amount;
    if (next < 0 || next > 99) return false;
    if (next === 0) delete stock[item];
    else stock[item] = next;
    return true;
}

export function applyLiveEdit(farm, order, position, { gameNow, now, random, speed, validateDecor, validatePlan }) {
    const { action, target, plot, name, model, level, index = -1, before, furniture } = order;
    const quantity = order.amount || 1;
    if (order.kind === 'equipment') {
        if (action !== 'fruit') return false;
        const tree = known(RECANTO_TREES, target), current = treeOf(farm, target);
        if (!tree || !current || !near(position, tree) || String(current.h) !== before
            || treeProgress(current, now, speed) < 1) return false;
        const product = 'prod:' + target;
        farm.inv[product] = (farm.inv[product] || 0) + RECANTO_TREE.fruits;
        current.h = now;
        return true;
    }
    if (order.kind === 'purchase') {
        const atShop = near(position, shop, 2.4);
        if (action === 'animal') {
            const animal = known(RECANTO_ANIMALS, target);
            if (!animal || !name || !farm.builds.includes(animal.home)) return false;
            const atHome = near(position, RECANTO_ANIMAL_AREAS[animal.home].sign);
            if ((!atShop && !atHome) || farm.animals.filter(a => a.s === target).length >= animal.max
                || animalNameTaken(name, farm.animals) || !pay(farm, animal.price)) return false;
            farm.animals.push({ s: target, n: name, h: 0, f: 0, p: 0 });
            return true;
        }
        if (action === 'feed') {
            const byAnimals = Object.values(RECANTO_ANIMAL_AREAS).some(area => near(position, area.sign));
            if ((!atShop && !byAnimals) || !pay(farm, RECANTO_FEED.price * quantity)) return false;
            farm.inv[RECANTO_FEED.key] = (farm.inv[RECANTO_FEED.key] || 0) + quantity;
            return true;
        }
        if (action === 'rename') {
            const animal = farm.animals.find(item => item.n === before);
            if (!animal || !name || !near(position, RECANTO_ANIMAL_AREAS[RECANTO_ANIMALS[animal.s].home].sign)
                || animalNameTaken(name, farm.animals, animal)) return false;
            animal.n = name;
            return true;
        }
        if (action === 'tool') {
            const tool = known(RECANTO_TOOLS, target);
            if (!tool || !farm.builds.includes('galpao') || !near(position, { x: 15.9, z: -7 }, 2.5)
                || toolLevel(farm, target) !== level || !pay(farm, tool.levels[level + 1]?.price)) return false;
            farm.tools[target] = level + 1;
            return true;
        }
        if (action === 'machine') {
            const machine = known(RECANTO_MACHINES, target);
            if (!machine || machine.building || farm.machines[target] || !near(position, RECANTO_WORKSHOP.sign, 2.5)
                || !pay(farm, machine.price)) return false;
            farm.machines[target] = { n: 0, g: 0, s: 0 };
            return true;
        }
        if (!atShop && !(action === 'tree' && near(position, RECANTO_ORCHARD_SIGN))) return false;
        if (action === 'seed' || action === 'surprise') {
            const season = recantoSeasonIndex(gameNow), day = recantoOrderDay(gameNow);
            const chosen = action === 'surprise' ? surpriseSeed(season, random) : target;
            const crop = known(RECANTO_CROPS, chosen);
            if (!crop) return false;
            const regular = action === 'seed';
            const n = regular ? quantity : 1;
            const limited = regular && !crop.seasons.includes(season);
            if (limited && greenhouseSeedsLeft(farm, day) < n) return false;
            if (!pay(farm, regular ? crop.seedPrice * n : RECANTO_SURPRISE.price)) return false;
            if (limited) {
                farm.gear.gn = (farm.gear.gd === day ? farm.gear.gn || 0 : 0) + n;
                farm.gear.gd = day;
            }
            const item = 'seed:' + chosen;
            farm.inv[item] = (farm.inv[item] || 0) + n;
            return true;
        }
        if (action === 'item') {
            const spec = known(supplied, target);
            if (!spec || !pay(farm, spec.price * quantity)) return false;
            farm.inv[spec.key] = (farm.inv[spec.key] || 0) + quantity;
        } else if (action === 'greenhouse' && !hasGreenhouse(farm)) {
            if (!pay(farm, RECANTO_GREENHOUSE.price)) return false;
            farm.gear = { ...farm.gear, gh: 1 };
        } else if (action === 'tree' && known(RECANTO_TREES, target) && !treeOf(farm, target)) {
            if (!pay(farm, RECANTO_TREE.price)) return false;
            farm.gear = { ...farm.gear, tr: { ...farm.gear?.tr, [target]: { t: now, h: 0 } } };
        } else if (action === 'perk' && known(RECANTO_PERKS, target)) {
            if (!pay(farm, perkNextPrice(farm, target))) return false;
            farm.perks = { ...farm.perks, [target]: perkLevel(farm, target) + 1 };
        } else return false;
        return true;
    }

    if (order.kind === 'estate') {
        if (action === 'field') {
            if (!near(position, fieldSign) || farm.field !== level || !pay(farm, FIELD_LEVEL_PRICES[level])) return false;
            farm.field++;
        } else if (action === 'building') {
            const building = known(RECANTO_BUILDINGS, target);
            if (!building || !near(position, { x: building.x, z: building.z + building.r * 0.7 + 0.5 })
                || farm.builds.includes(target) || !pay(farm, building.price)) return false;
            farm.builds.push(target);
        } else {
            const lot = known(RECANTO_PLOTS, target);
            if (!lot?.field || !near(position, lotSign(lot))) return false;
            if (action === 'plot' && !farm.plots[target]) {
                if (!pay(farm, lot.price)) return false;
                farm.plots[target] = { k: '' };
            } else if (action === 'build' && farm.plots[target]?.k === '') {
                if (model === 'field') {
                    if (!pay(farm, lot.fieldPrice)) return false;
                    farm.plots[target] = { k: 'field' };
                } else {
                    const house = known(RECANTO_HOUSES, model), size = plotSize(target);
                    if (!house || house.w > size.w + 0.01 || house.d > size.d + 0.01 || !pay(farm, house.price)) return false;
                    farm.plots[target] = newHouseOnPlot(model);
                }
            } else return false;
        }
        return true;
    }

    const interior = !!plot;
    const house = interior ? farm.plots[plot] : null;
    if (interior ? house?.k !== 'house' || position.area !== plot : position.area !== 'outside') return false;
    if (action === 'plan') {
        if (!house || !order.plan || JSON.stringify(house.pl?.[house.m] || null) !== before) return false;
        const trusted = validatePlan?.(plot, order.plan);
        if (!trusted) return false;
        house.pl = { ...house.pl, [house.m]: trusted };
        return true;
    }
    if (action === 'model') {
        const def = known(RECANTO_HOUSES, model);
        if (!house || !def || house.m !== target || model === target || house.it.length) return false;
        const size = plotSize(plot);
        if (def.w > size.w + 0.01 || def.d > size.d + 0.01) return false;
        if (!house.hs.includes(model)) {
            if (!pay(farm, def.price)) return false;
            house.hs.push(model);
        }
        house.m = model;
        return true;
    }
    const stock = interior ? farm.furn : farm.garden.stock;
    const placed = interior ? house.it : farm.garden.items;
    const catalog = interior ? RECANTO_FURNITURE : RECANTO_GARDEN_DECOR;
    if (action === 'buy') {
        const item = known(catalog, target);
        if (!item || item.gift || (item.wardrobe && (stock.wardrobe || housesHaveWardrobe(farm.plots))) || !changeStock(stock, target, 1)) return false;
        return pay(farm, item.price);
    }
    const previous = index < 0 ? null : placed[index];
    if (index >= 0 && (!previous || furnitureProof(previous) !== before)) return false;
    if (action === 'store') {
        if (!previous || !changeStock(stock, previous.i, 1)) return false;
        placed.splice(index, 1);
        return true;
    }
    if (action !== 'place' || !furniture || !known(catalog, furniture.i) || (previous && previous.i !== furniture.i)
        || !validateDecor?.(plot, furniture, index)) return false;
    if (previous) placed[index] = furniture;
    else {
        if (placed.length >= (interior ? HOUSE_MAX_ITEMS : GARDEN_MAX_ITEMS) || !changeStock(stock, furniture.i, -1)) return false;
        placed.push(furniture);
    }
    return true;
}
