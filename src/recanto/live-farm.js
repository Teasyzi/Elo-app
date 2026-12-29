import {
    LIVE_FARM_FIELDS, mergeLiveFarm, diffLiveFarm, resolveLiveFarmCommand, takeLiveFarm
} from '../../shared/recanto-live-farm.js';
import { migrateFarmState } from './farm-model.js';

// O dono valida comandos; a visita só troca inventário e plantações após receber o estado do dono.
export function attachLiveFarm({ live, owner, visiting, farm, personal, place, speed, clockNow, validateDecor, validatePlan, changed, persist, progress, toast }) {
    const farmPlace = 'f:' + owner;
    const client = crypto.randomUUID();
    let epoch = crypto.randomUUID(), revision = 0, cursor = 0, lastSnapshot, lastSend = -Infinity;
    let linked = false, ready = false, timer, pending, requestAt = -Infinity;
    const receipts = new Map(), replies = new Map(), counters = new Map();
    const together = () => owner && place() === farmPlace && live.state.connected && live.state.active
        && live.state.profile?.place === farmPlace && !document.hidden;
    const showWaiting = () => toast('Esperando a fazenda do seu par…');

    function cancelPending(message) {
        if (!pending) return;
        clearTimeout(pending.wait);
        pending = null;
        if (message) toast(message);
    }

    function apply(patch, full = false) {
        const previousGear = farm.gear;
        const updated = migrateFarmState(mergeLiveFarm(farm, patch, full));
        for (const key of LIVE_FARM_FIELDS) {
            if (Object.hasOwn(updated, key)) farm[key] = updated[key];
            else delete farm[key];
        }
        changed(full ? LIVE_FARM_FIELDS : Object.keys(patch), previousGear);
    }

    function flush() {
        clearTimeout(timer);
        timer = null;
        if (!linked || !together() || visiting) return;
        const snapshot = takeLiveFarm(farm);
        const full = !lastSnapshot;
        const fields = full ? snapshot : diffLiveFarm(lastSnapshot, snapshot);
        if (full || Object.keys(fields).length) {
            const next = revision + 1;
            if (!live.farm({ t: 'f', place: farmPlace, epoch, rev: next, full, fields })) return;
            lastSnapshot = snapshot;
            revision = next;
            lastSend = performance.now();
        }
        for (const [id, receipt] of replies) {
            if (live.farm({ ...receipt, id, place: farmPlace, epoch, rev: revision })) replies.delete(id);
        }
    }
    function schedule(full = false) {
        if (!linked || visiting) return;
        if (full) lastSnapshot = null;
        timer ??= setTimeout(flush, Math.max(0, 250 - (performance.now() - lastSend)));
    }
    function snapshotPlease() {
        const now = performance.now();
        if (now - requestAt < 500) return;
        requestAt = now;
        live.farm({ t: 'farm-ready', place: farmPlace });
    }
    function resetHost() {
        epoch = crypto.randomUUID();
        revision = 0;
        lastSnapshot = null;
        receipts.clear();
        replies.clear();
        counters.clear();
    }
    function refresh() {
        const next = !!together();
        if (linked === next) return;
        linked = next;
        if (linked && visiting) snapshotPlease();
        if (linked && !visiting) schedule(true);
        if (!linked) {
            ready = false;
            if (pending) pending.needsRetry = true;
            if (!visiting) clearTimeout(timer);
            timer = null;
        }
        changed([]);
    }

    function handleOp(op) {
        const previous = receipts.get(op.id);
        if (previous && op.epoch === epoch) {
            replies.set(op.id, previous);
            schedule();
            return;
        }
        const counter = counters.get(op.client) ?? 0;
        let response = { t: 'no' };
        if (epoch === op.epoch && op.seq > counter && (counters.has(op.client) || counters.size < 32)) {
            counters.set(op.client, op.seq);
            const pos = live.state.position;
            const result = pos?.place === farmPlace ? resolveLiveFarmCommand(farm, op.command, pos, { speed: speed(), gameNow: clockNow?.(), validateDecor, validatePlan }) : null;
            if (result && result.energy + op.energy >= 0 && result.water + op.water >= 0) {
                apply(result.patch);
                for (const event of result.progress) progress(...event);
                persist();
                response = { t: 'ok', energy: result.energy, water: result.water };
            }
        }
        receipts.set(op.id, response);
        if (receipts.size > 128) receipts.delete(receipts.keys().next().value);
        replies.set(op.id, response);
        schedule();
    }

    function onMessage(_state, message) {
        refresh();
        if (!linked || message.place !== farmPlace) return;
        if (!visiting) {
            if (message.t === 'farm-ready') schedule(true);
            if (message.t === 'op') handleOp(message);
            return;
        }
        if (message.t === 'f') {
            if (message.epoch !== epoch && !message.full) { snapshotPlease(); return; }
            if (message.epoch === epoch && message.rev <= revision) return;
            if (message.epoch === epoch && message.rev !== revision + 1 && !message.full) { snapshotPlease(); return; }
            if (pending && pending.payload.epoch !== message.epoch) cancelPending('Seu par reabriu a fazenda. Confira a ação antes de repetir.');
            epoch = message.epoch;
            revision = message.rev;
            ready = true;
            apply(message.fields, message.full);
            if (pending && pending.retriedWhile !== revision) {
                pending.retriedWhile = revision;
                if (pending.needsRetry) live.farm(pending.payload);
                pending.needsRetry = false;
            }
        }
        if ((message.t === 'ok' || message.t === 'no') && pending?.payload.id === message.id) {
            if (message.t === 'ok' && epoch === message.epoch) {
                personal.receipt(message.energy, message.water, pending.payload.command);
                cancelPending();
                toast('Ação confirmada na fazenda.');
            } else cancelPending('A fazenda já mudou. Confira e tente outra ação.');
            changed([]);
        }
    }

    const stop = live.listen(onMessage);
    function disconnect() {
        if (pending) pending.needsRetry = true;
        refresh();
    }
    window.addEventListener('offline', disconnect);
    document.addEventListener('visibilitychange', disconnect);
    refresh();

    return {
        refresh,
        touch: schedule,
        get joined() { return linked && (ready || !visiting); },
        get waiting() { return !!pending; },
        submit(command) {
            if (!visiting || !linked || !ready || pending) { showWaiting(); return false; }
            const resources = personal.read();
            const payload = {
                t: 'op', id: crypto.randomUUID(), client, seq: ++cursor, epoch, place: farmPlace, command,
                energy: resources.energy, water: resources.water
            };
            if (!live.farm(payload)) { showWaiting(); return false; }
            const wait = setTimeout(showWaiting, 4000);
            pending = { payload, wait, needsRetry: false, retriedWhile: -1 };
            return true;
        },
        dispose() {
            stop();
            clearTimeout(timer);
            cancelPending();
            resetHost();
            window.removeEventListener('offline', disconnect);
            document.removeEventListener('visibilitychange', disconnect);
        }
    };
}
