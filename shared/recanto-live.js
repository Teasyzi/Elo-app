// Protocolo do Recanto ao vivo. Só mensagens conhecidas chegam ao outro aparelho.
export const LIVE_VERSION = 1;
export const LIVE_PROTOCOL = 'elo-recanto-v1';
export const LIVE_MAX_MESSAGE = 256 * 1024;
export const liveId = value => typeof value === 'string' && /^[\w-]{1,160}$/.test(value);
const idShort = value => typeof value === 'string' && /^[\w-]{1,48}$/.test(value);

export const livePlace = (value, members) => value === 'v'
    || (typeof value === 'string' && value.startsWith('f:') && members.includes(value.slice(2)));

const validPos = value => Number.isFinite(value) && Math.abs(value) < 250;
const motions = new Set(['idle', 'walk', 'run', 'jump', 'sit']);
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
            ? { t, v: LIVE_VERSION, place, look } : null;
    }
    if (t === 'p') {
        const { x, y, z, yaw, motion } = message;
        if (!livePlace(place, members) || !idShort(area) || ![x, y, z, yaw].every(validPos) || !motions.has(motion)) return null;
        return { t, place, area, x, y, z, yaw, motion };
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
    if ((t === 'vem' || t === 'move') && idShort(id) && livePlace(place, members)) return { t, id, place };
    return null;
}

export function interpolatePartner(from, to, fraction) {
    const delta = Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw));
    if (from.place !== to.place || from.area !== to.area || Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z) > 6) return to;
    const t = Math.max(0, Math.min(1, fraction));
    return {
        ...to, x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t,
        z: from.z + (to.z - from.z) * t, yaw: from.yaw + delta * t
    };
}
