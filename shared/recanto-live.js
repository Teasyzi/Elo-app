import { cleanFarmCommand, LIVE_FARM_FIELDS } from './recanto-live-farm.js';
import { dishOf } from './recanto-cozinha.js';

// Protocolo do Recanto ao vivo. Só mensagens conhecidas chegam ao outro aparelho.
export const LIVE_VERSION = 1;
export const LIVE_PROTOCOL = 'elo-recanto-v1';
export const LIVE_MAX_MESSAGE = 256 * 1024;
// Emotes de uma pessoa só (acenar, sim, não, dançar) e as mãos dadas automáticas no banco: adiados.
export const LIVE_EMOTES_ENABLED = false;
const soloEmotes = new Set(['Wave', 'Yes', 'No', 'Dance']);
export const isLiveEmote = message => message.t === 'a' && soloEmotes.has(message.name);
export const liveId = value => typeof value === 'string' && /^[\w-]{1,160}$/.test(value);
const idShort = value => typeof value === 'string' && /^[\w-]{1,48}$/.test(value);

export const livePlace = (value, members) => value === 'v'
    || (typeof value === 'string' && value.startsWith('f:') && members.includes(value.slice(2)));

const validPos = value => Number.isFinite(value) && Math.abs(value) < 250;
const motions = new Set(['idle', 'walk', 'run', 'jump', 'sit']);
const gestures = new Set(['hug', 'kiss', 'dance', 'hands']);
// Quem aceita manda onde os dois estavam ([x, z] de quem convidou e [x, z] de quem aceitou): a cena é a mesma nos dois aparelhos.
export function liveGesture({ id, kind, step, place, area, at }) {
    if (!idShort(id) || !gestures.has(kind) || !['ask', 'yes', 'end'].includes(step) || !idShort(area)) return null;
    if (step !== 'yes') return { t: 'g', id, kind, step, place, area };
    return Array.isArray(at) && at.length === 4 && at.every(validPos) ? { t: 'g', id, kind, step, place, area, at } : null;
}

const spot = value => Array.isArray(value) && value.length === 3 && value.every(validPos);
const within = (value, low, high) => Number.isFinite(value) && value >= low && value <= high;
// Um peixe dado de presente. Quem recebe confere no catálogo se ele existe (cleanCatch).
function liveGift({ id, step, place, area, fish }) {
    if (!idShort(id) || !['give', 'got', 'no'].includes(step) || !idShort(area)) return null;
    if (step !== 'give') return { t: 'gift', id, step, place, area };
    return fish && idShort(fish.id) && within(fish.cm, 0, 255) && within(fish.grow, 0, 1)
        ? { t: 'gift', id, step, place, area, fish: { id: fish.id, cm: fish.cm, grow: fish.grow } } : null;
}
// O convite para comer um prato junto. ask e eat dizem qual é o prato. fresh: acabou de sair do fogão; own: é de quem convida.
function liveMeal({ id, step, place, area, dish, fresh, own }) {
    if (!idShort(id) || !['ask', 'yes', 'eat', 'no'].includes(step) || !idShort(area) || place === 'v') return null;
    if (step === 'yes' || step === 'no') return { t: 'meal', id, step, place, area };
    return typeof dish === 'string' && dishOf(dish) ? { t: 'meal', id, step, place, area, dish, ...(step === 'ask' && fresh === true ? { fresh } : {}), ...(step === 'ask' && own === true ? { own } : {}) } : null;
}
// A linha na água. rod: qual vara. pull: a força na linha. prey: o peixe que está lutando. got e cm: o que saiu da água.
// Aparelhos com a versão antiga não mandam rod, pull, cm nem prey, e ignoram.
function liveFishing(value) {
    if (!value || !spot(value.bob) || !within(value.pitch, -180, 180) || !within(value.swing, -100, 100) || typeof value.shown !== 'boolean') return null;
    const { bob, pitch, swing, shown, got, rod, pull, cm, prey } = value;
    return {
        bob, pitch, swing, shown, got: idShort(got) ? got : '',
        ...([0, 1, 2].includes(rod) ? { rod } : {}), ...(within(pull, 0, 2) ? { pull } : {}), ...(within(cm, 1, 255) ? { cm } : {}),
        ...(prey && idShort(prey.id) && within(prey.cm, 0, 255) && spot(prey.at) && within(prey.yaw, -10, 10)
            ? { prey: { id: prey.id, cm: prey.cm, at: prey.at, yaw: prey.yaw } } : {})
    };
}
const lookFields = new Set(['wear', 'body', 'skin', 'skinTone', 'hair', 'hairColor', 'top', 'topColor', 'bottom', 'bottomColor',
    'shoes', 'shoesColor', 'glasses', 'glassesColor', 'facialHair', 'facialHairColor', 'eyeColor', 'eyes', 'browStyle', 'browColor',
    'lashes', 'freckles', 'blush', 'mouth', 'lips', 'eyeshadow', 'face', 'faceShape', 'eyesShape', 'nose', 'earrings', 'accessory',
    'eyeSize', 'eyeSpacing', 'browAngle', 'noseSize', 'mouthSize', 'beard', 'beardColor', 'skinId']);
const looks = value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const cleaned = {};
    for (const key of Object.keys(value)) {
        if (!lookFields.has(key)) continue;
        const item = value[key];
        if (typeof item === 'string' && item.length <= 90) cleaned[key] = item;
        if (typeof item === 'boolean' || Number.isFinite(item) && Math.abs(item) <= 100) cleaned[key] = item;
        if (key === 'wear' && item && typeof item === 'object' && !Array.isArray(item)) {
            cleaned.wear = Object.fromEntries(Object.entries(item).slice(0, 8)
                .filter(([slot, id]) => idShort(slot) && typeof id === 'string' && id.length <= 90));
        }
    }
    return cleaned;
};

export function liveMessage(message, members) {
    if (!message || typeof message !== 'object') return null;
    const { t, place, area, id } = message;
    if (t === 'oi') {
        const look = looks(message.look);
        return message.v === LIVE_VERSION && livePlace(place, members) && look
            ? { t, v: LIVE_VERSION, place, look, ...(message.gestures === true ? { gestures: true } : {}), ...(message.gifts === true ? { gifts: true } : {}), ...(message.trips === true ? { trips: true } : {}), ...(message.meals === true ? { meals: true } : {}) } : null;
    }
    if (t === 'p') {
        const { x, y, z, yaw, motion } = message;
        if (!livePlace(place, members) || !idShort(area) || ![x, y, z, yaw].every(validPos) || !motions.has(motion)) return null;
        const fishing = liveFishing(message.fishing);
        return { t, place, area, x, y, z, yaw, motion, ...(motion === 'sit' && message.bench === true ? { bench: true } : {}),
            ...(motion === 'sit' && ['lie', 'sleep'].includes(message.rest) ? { rest: message.rest } : {}), ...(fishing ? { fishing } : {}) };
    }
    if (t === 'a') {
        const { name, prop, speed, upTo } = message;
        if (!idShort(name) || !livePlace(place, members) || !idShort(area)) return null;
        return {
            t, place, area, name,
            ...(idShort(prop) ? { prop } : {}),
            ...(Number.isFinite(speed) && speed >= 0.25 && speed <= 4 ? { speed } : {}),
            ...(Number.isFinite(upTo) && upTo >= 0 && upTo <= 6 ? { upTo } : {})
        };
    }
    if (t === 'vis') return typeof message.active === 'boolean' ? { t, active: message.active } : null;
    if (t === 'g') return livePlace(place, members) ? liveGesture(message) : null;
    if (t === 'gift') return livePlace(place, members) ? liveGift(message) : null;
    if (t === 'meal') return livePlace(place, members) ? liveMeal(message) : null;
    // O convite para ir junto a Akai Ville: vale de qualquer fazenda para qualquer fazenda.
    if (t === 'trip') return livePlace(place, members) && idShort(id) && ['ask', 'yes', 'no'].includes(message.step) ? { t, id, step: message.step, place } : null;
    if (t === 'animals' && livePlace(place, members) && place !== 'v' && Array.isArray(message.animals) && message.animals.length <= 14) {
        const animals = message.animals.filter(a => Array.isArray(a) && a.length === 5 && typeof a[0] === 'string' && a[0].length <= 20
            && a.slice(1, 4).every(validPos) && ['idle', 'walk', 'run'].includes(a[4]));
        return { t, place, animals };
    }
    if ((t === 'vem' || t === 'move') && idShort(id) && livePlace(place, members)) return { t, id, place };
    if (!livePlace(place, members) || place === 'v') return null;
    if (t === 'farm-ready') return { t, place };
    const { epoch, rev, client, seq, energy, water } = message;
    if (!idShort(epoch)) return null;
    if (t === 'op') {
        const command = cleanFarmCommand(message.command);
        return command && idShort(id) && idShort(client) && Number.isSafeInteger(seq) && seq > 0
            && Number.isFinite(energy) && energy >= 0 && energy <= 150 && Number.isInteger(water) && water >= 0 && water <= 80
            ? { t, id, client, seq, place, epoch, command, energy, water } : null;
    }
    if (!Number.isSafeInteger(rev) || rev < 1) return null;
    if (t === 'f' && typeof message.full === 'boolean' && message.fields && typeof message.fields === 'object' && !Array.isArray(message.fields)) {
        const fields = Object.fromEntries(LIVE_FARM_FIELDS.filter(key => Object.hasOwn(message.fields, key)).map(key => [key, message.fields[key]]));
        return { t, place, epoch, rev, full: message.full, fields };
    }
    if (t === 'no' && idShort(id)) return { t, id, place, epoch, rev };
    if (t === 'ok' && idShort(id) && Number.isFinite(energy) && energy >= -27 && energy <= 150
        && Number.isInteger(water) && water >= -9 && water <= 0) return { t, id, place, epoch, rev, energy, water };
    return null;
}

export function interpolatePartner(from, to, fraction) {
    const delta = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
    if (from.place !== to.place || from.area !== to.area || Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z) > 6) return to;
    const t = Math.max(0, Math.min(1, fraction));
    return {
        ...to, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t,
        z: from.z + (to.z - from.z) * t, yaw: from.yaw + delta * t,
        ...(to.fishing && from.fishing ? { fishing: betweenLines(from.fishing, to.fishing, t) } : {})
    };
}
// A boia e o peixe andam junto com a pessoa. Boia que pulou longe foi lançada de novo: aparece no lugar.
const mixed = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
function betweenLines(from, to, t) {
    if (Math.hypot(...to.bob.map((value, i) => value - from.bob[i])) > 3) return to;
    const number = key => (Number.isFinite(from[key]) && Number.isFinite(to[key]) ? { [key]: from[key] + (to[key] - from[key]) * t } : {});
    const turn = to.prey && from.prey ? Math.atan2(Math.sin(to.prey.yaw - from.prey.yaw), Math.cos(to.prey.yaw - from.prey.yaw)) : 0;
    return {
        ...to, bob: mixed(from.bob, to.bob, t), ...number('pitch'), ...number('swing'), ...number('pull'),
        ...(to.prey && from.prey?.id === to.prey.id ? { prey: { ...to.prey, at: mixed(from.prey.at, to.prey.at, t), yaw: from.prey.yaw + turn * t } } : {})
    };
}
