import { LIVE_EMOTES_ENABLED, LIVE_MAX_MESSAGE, LIVE_VERSION, isLiveEmote, liveMessage } from '../../shared/recanto-live.js';

export const liveEnabled = (setting, id) => {
    const list = typeof setting === 'string' ? setting.split(',').map(part => part.trim()) : [];
    return list.includes('on') || (id !== 'off' && list.includes(id));
};

export function parseLiveMessage(raw, sender, now = Date.now()) {
    if (typeof raw !== 'string' || raw.length > LIVE_MAX_MESSAGE || new TextEncoder().encode(raw).length > LIVE_MAX_MESSAGE) return { close: 1009 };
    const elapsed = Math.max(0, now - sender.at);
    sender.tokens = Math.min(20, sender.tokens + elapsed / 50);
    sender.at = now;
    if (sender.tokens < 1) return { close: 1008 };
    sender.tokens -= 1;
    let input;
    try { input = JSON.parse(raw); } catch (_) { return {}; }
    if (input?.t === 'oi' && input.v !== LIVE_VERSION) return { close: 4002 };
    const message = liveMessage(input, [sender.uid, sender.partnerUid]);
    if (!message || (!LIVE_EMOTES_ENABLED && isLiveEmote(message))) return {};
    if (message.t === 'oi') {
        sender.hello = message;
        if (sender.move?.place === message.place) sender.move = null;
    }
    if (message.t === 'p') {
        if (sender.active === false || message.place !== sender.hello?.place) return {};
        if (!LIVE_EMOTES_ENABLED) delete message.bench;
        sender.position = message;
    }
    if (message.t === 'vis') sender.active = message.active;
    if (['a', 'vem', 'move', 'trip'].includes(message.t) && sender.active === false) return {};
    if (message.t === 'a' && message.place !== sender.hello?.place) return {};
    if (['vem', 'trip'].includes(message.t) && message.place !== sender.hello?.place) return {};
    if (['g', 'gift', 'meal'].includes(message.t) && (sender.active === false || message.place !== sender.hello?.place || message.area !== sender.position?.area)) return {};
    if (['f', 'ok', 'no', 'op', 'farm-ready', 'animals'].includes(message.t)) {
        const host = ['f', 'ok', 'no', 'animals'].includes(message.t) ? sender.uid : sender.partnerUid;
        if (sender.active === false || message.place !== sender.hello?.place || message.place !== 'f:' + host) return {};
    }
    return { message: { ...message, uid: sender.uid, ...(message.t === 'oi' ? { name: sender.name } : {}) } };
}
