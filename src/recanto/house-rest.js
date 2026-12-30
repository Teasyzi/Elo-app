// Usar os móveis da casa: sentar, deitar e dormir. As contas ficam em house-seats.js; aqui, o que acontece na tela.
import { SLEEP_ENERGY, SLEEP_SECONDS, newRest, restStep, sleepText, sleepWait } from './house-seats.js';

const LIE_DOWN = 1.3;    // sentar na cama e se deitar, antes de o sono começar (s)
const CLOSE_ZOOM = 0.62; // a câmera chega mais perto de quem está usando um móvel
const TALK_RANGE = 2.4;  // "sentou com você": mesmo sofá ou a cadeira do outro lado da mesa
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const smooth = t => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

// energy(): a energia de quem joga ({ now, max, slept, add, keep }), ou null na visita sem o dono, que não mostra energia.
// mate(): a pose do par neste mesmo cômodo da casa ({ x, y, z, yaw, motion, rest, active }), ou null.
export function createHouseRest({ root, house, player, cam, fx, toast, sfx, speed, energy, mate, side, mateName, getSeat, sitOn, standUp }) {
    let cur = null; // o móvel em uso

    const taken = spot => { const p = mate(); return p?.motion === 'sit' && apart(p, spot) < 0.45; };
    const canSleep = (e = energy()) => !!e && e.now < e.max - 0.5 && !sleepWait(e.slept, Date.now(), speed());
    const beside = () => {
        const p = mate();
        if (p?.motion !== 'sit') return null;
        return (cur.bed ? p.rest && cur.spots.some(s => apart(p, s) < 0.45) : apart(p, getSeat()) < TALK_RANGE) ? p : null;
    };
    const use = found => {
        const { spot, bed, key } = found, sleeps = bed && canSleep(), e = energy();
        sitOn({ key, bed, x: spot.x, z: spot.z, rot: spot.rot, seatY: found.y, back: { x: player.x, z: player.z },
            hint: { x: spot.x, z: spot.z, y: found.y + (bed ? 0.7 : 1.2) } });
        if (getSeat()?.key !== key) return;
        cur = { key, bed, spots: found.spots, rest: bed ? newRest(sleeps) : null, wait: LIE_DOWN, beat: 0, zoom: cam.tZoom, near: Math.min(cam.tZoom, CLOSE_ZOOM) };
        cur.company = !!beside();
        cam.tZoom = cur.near;
        if (bed && e && !sleeps) {
            const wait = sleepWait(e.slept, Date.now(), speed());
            toast(wait ? `Próximo sono em ${sleepText(wait)}` : 'Energia cheia: seu sono fica guardado');
        }
    };
    const action = () => {
        const found = house.nearSeat(player, taken, mate() ? side() : 0);
        if (!found) return null;
        const act = { kind: 'house', visitOk: true, anim: null, at: { x: found.x, z: found.z, y: found.y + 1 }, run: () => use(found) };
        if (!found.spot) return { ...act, label: 'Ocupado', icon: found.bed ? 'ph-bed' : 'ph-armchair', disabled: true };
        if (!found.bed) return { ...act, label: found.label, icon: 'ph-armchair' };
        const e = energy();
        return canSleep(e) ? { ...act, kind: 'sleep', label: `Dormir (+${Math.min(SLEEP_ENERGY, Math.ceil(e.max - e.now))} ⚡)`, icon: 'ph-moon-stars' }
            : { ...act, label: 'Deitar', icon: 'ph-bed' };
    };
    const asleep = () => !!cur?.rest?.asleep && cur.wait <= 0;
    const end = () => {
        if (!cur) return;
        if (cam.tZoom === cur.near) cam.tZoom = cur.zoom; // se a pessoa mexeu no zoom, fica como ela deixou
        cur = null;
        root.classList.remove('is-asleep');
    };
    // "zZ" subindo da cabeça de quem dorme.
    const snore = (hip, yaw, y, big) => fx.float({ x: hip.x - Math.sin(yaw) * 0.75, z: hip.z - Math.cos(yaw) * 0.75 }, big ? 'Z' : 'z', big ? 'snore is-big' : 'snore', { y });
    const wake = got => {
        const e = energy();
        if (!e) return;
        const gain = got === 'full' ? e.max - e.now : Math.min(SLEEP_ENERGY, e.max - e.now);
        e.add(gain);
        e.keep();
        sfx('claim');
        toast(got === 'full' ? 'Vocês dormiram juntos: energia cheia 💗' : `Bom dia! +${Math.ceil(gain)} ⚡`);
    };
    const update = dt => {
        const pal = mate();
        if (pal?.rest === 'sleep' && pal.active) {
            const was = Math.floor(snoreAt); snoreAt += dt / 0.9;
            if (Math.floor(snoreAt) !== was) snore(pal, pal.yaw, pal.y + 1.3, was % 2);
        }
        if (!cur) return;
        const seat = getSeat();
        if (seat?.key !== cur.key) { end(); return; }
        // O par guardou ou mudou o móvel de lugar, ou a pessoa começou a decorar.
        if (house.decorating || !house.hasSeat(cur.key)) { standUp(); end(); return; }
        const buddy = beside();
        if (buddy && !cur.company) toast(`${mateName()} ${cur.bed ? 'deitou do seu lado' : 'sentou com você'} 💗`);
        cur.company = !!buddy;
        if (!cur.bed) return;
        // "Levantar" fica na ponta da cama mais longe da câmera, para não tampar o rosto.
        const tip = Math.cos(seat.rot - cam.yaw) >= 0 ? -1.15 : 1;
        seat.hint.x = seat.x + Math.sin(seat.rot) * tip; seat.hint.z = seat.z + Math.cos(seat.rot) * tip;
        if (cur.wait > 0) cur.wait -= dt;
        else {
            cur.together = !!buddy?.active;
            const got = restStep(cur.rest, dt, cur.together);
            if (got) wake(got);
        }
        const sleeping = asleep();
        player.char?.lie?.(true, sleeping);
        root.classList.toggle('is-asleep', sleeping);
        if (sleeping && (cur.beat += dt) > 0.9) { cur.beat = 0; snore(seat, seat.rot, seat.seatY + 0.55, cur.big = !cur.big); }
    };
    let snoreAt = 0;
    return {
        action, update, end, use,
        get pose() { return cur?.bed ? (asleep() ? 'sleep' : 'lie') : ''; },
        // Enquanto dorme, a barra mostra a energia subindo; ela só é ganha no fim.
        shownEnergy(now, max) {
            if (!asleep()) return now;
            const k = smooth((cur.rest.got ? cur.rest.pair : cur.rest.t) / SLEEP_SECONDS);
            return now + ((cur.together ? max : Math.min(max, now + SLEEP_ENERGY)) - now) * k;
        }
    };
}
