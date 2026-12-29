// Gestos do casal na tela: anda com os dois, chega a câmera perto, solta corações e entrega a energia do dia.
// O convite fica em live-gestures.js, o movimento em pair-motion.js e as poses em partner-pose.js.
import { recantoOrderDay } from '../../shared/recanto.js';
import { pairGain } from './farm-model.js';
import { easeBetween, handSlot, pairPath, pairSlots } from './pair-motion.js';
import { poseCouple } from './partner-pose.js';

const LET_GO = 0.35;      // soltar os braços quando alguém para no meio (s)
const MIN_SECONDS = 3;    // um toque sem querer não gasta o gesto do dia
const SWING = { size: 0.09, turn: Math.PI * 2 / 0.95, speed: 1.35 }; // balanço das mãos dadas ao andar
// De onde a câmera olha: zoom, altura (rad) e quanto ela sai do lado do casal.
const SHOTS = { hug: { zoom: 0.33, pitch: 0.3, aside: 0.66 }, kiss: { zoom: 0.3, pitch: 0.22, aside: 0 }, dance: { zoom: 0.34, pitch: 0.34, aside: 0 }, hands: { zoom: 0.5 } };
const HEARTS = { hug: [1.4, 3.5, 0.45], kiss: [1.7, 3, 0.3], dance: [1, Infinity, 1.5], hands: [0.9, Infinity, 1.7] }; // de, até, a cada (s)
const CAMERA_WAIT = 0.24; // primeiro chega perto e só então desce e vira: longe e baixa, ela passaria por dentro dos telhados
const STOP = { dance: 'Parar de dançar', hands: 'Soltar a mão' };
const mix = (a, b, t) => a + (b - a) * t;
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// gestures(): o convite atual. partner(): onde o par está agora. deck(corpo): altura do chão. energy(): a energia de quem joga.
export function createCouple({ player, cam, basePitch, minPitch, fx, toast, sfx, step, deck, gestures, partner, side, energy, walkSpeed, leaveFace }) {
    let pair = null, view = null, slots = null, offset = null, shot = null, later = null, left = 0, beat = 0, phase = 0, sway = 0;

    const aim = ({ kind, start }) => {
        leaveFace();
        const { zoom, pitch, aside } = SHOTS[kind], old = {}, near = {};
        const set = (key, value) => { old[key] = cam[key]; near[key] = cam[key] = value; };
        shot = { old, near };
        set('tZoom', Math.min(cam.tZoom, zoom));
        if (pitch !== undefined) {
            later = { wait: CAMERA_WAIT, run() {
                // De lado para o casal, pelo lado mais perto de onde a câmera já está.
                const [a, b] = start, axis = Math.atan2(b.x - a.x, b.z - a.z);
                const ways = [-Math.PI / 2, Math.PI / 2].map(way => turn(cam.yaw, axis + way + aside));
                set('tYaw', cam.yaw + ways.sort((x, y) => Math.abs(x) - Math.abs(y))[0]);
                set('tPitch', Math.max(pitch, minPitch()) - basePitch());
            } };
        }
    };
    const hurry = () => { const next = later; later = null; next?.run(); };
    const begin = next => {
        hurry();
        pair = next; left = 1; beat = -Infinity; phase = sway = 0; slots = null;
        const mine = next.start[next.leader ? 0 : 1];
        offset = { x: player.x - mine.x, z: player.z - mine.z };
        player.char?.rest?.();
        aim(next);
    };
    const finish = () => {
        pair = slots = null;
        // Se a pessoa mexeu na câmera durante o gesto, fica como ela deixou.
        const { old, near } = shot, back = key => { if (key in near && Math.abs(cam[key] - near[key]) < 0.01) cam[key] = old[key]; };
        back('tYaw'); back('tPitch');
        later = { wait: CAMERA_WAIT, run: () => back('tZoom') };
    };
    const seconds = () => (performance.now() - pair.since) / 1000;

    return {
        get view() { return view; },
        // No meio dos dois, para a câmera; null fora de um gesto.
        get center() { return pair && view ? { x: (view.me.x + view.other.x) / 2, z: (view.me.z + view.other.z) / 2 } : null; },
        // Os dois conseguem fazer o caminho do gesto sem bater em nada?
        fits: (kind, start) => pairPath(kind, start).every((path, i) => {
            const body = { x: start[i].x, z: start[i].z };
            return path.every(p => { step(body, p.x - body.x, p.z - body.z); return Math.hypot(body.x - p.x, body.z - p.z) < 0.05; });
        }),
        action() {
            const now = gestures()?.current;
            if (!now) return null;
            if (!STOP[now.kind]) return { label: '', visitOk: true, disabled: true };
            return { kind: 'house', label: STOP[now.kind], icon: 'ph-hand-palm', visitOk: true, anim: null, at: { x: player.x, z: player.z, y: 1.6 }, run: () => gestures()?.release() };
        },
        // O primeiro gesto do dia rende energia.
        ended(_kind, lasted) {
            const own = energy(), day = recantoOrderDay(Date.now());
            const gain = own && lasted >= MIN_SECONDS ? pairGain(own.stats, day, own.now, own.max) : 0;
            if (!gain) return;
            own.add(gain);
            own.mark({ paired: day });
            sfx('claim');
            toast(`Primeiro gesto do dia: +${Math.ceil(gain)} ⚡ 💗`);
        },
        // Antes de andar. null: sem gesto. leads: anda normal, guiando o par. Senão, o gesto já colocou a pessoa no lugar.
        move(dt, steering, blocked) {
            if (later && (later.wait -= dt) <= 0) hurry();
            let now = gestures()?.current;
            if (now && (blocked || !partner() || !gestures().together || (now.kind === 'dance' && steering))) { gestures().release(); now = null; }
            if (pair && pair !== now) finish();
            if (!now) return null;
            if (!pair) begin(now);
            if (pair.kind === 'hands') {
                if (pair.leader) return { leads: true };
                const slot = handSlot(partner(), side()), dx = slot.x - player.x, dz = slot.z - player.z, was = { x: player.x, z: player.z };
                // A posição segue a mesma amostra que desenha quem guia, sem uma segunda camada de atraso.
                const t = seconds(), follow = t > 0.52 && Math.hypot(dx, dz) < 0.32 ? 1 : 1 - Math.exp(-dt * 14);
                step(player, dx * follow, dz * follow);
                player.dir.set(Math.sin(slot.yaw), 0, Math.cos(slot.yaw));
                const moved = Math.hypot(player.x - was.x, player.z - was.z);
                return { walk: moved > dt * 0.12, speed: Math.min(walkSpeed * 1.5, moved / dt), lift: 0, yaw: t > 0.52 ? slot.yaw : undefined };
            }
            const t = seconds();
            slots = pairSlots(pair.kind, pair.start, t);
            const mine = slots[pair.leader ? 0 : 1], late = 1 - easeBetween(0, 0.5, t);
            player.x = mine.x + offset.x * late; player.z = mine.z + offset.z * late;
            player.dir.set(Math.sin(mine.yaw), 0, Math.cos(mine.yaw));
            return mine;
        },
        // Depois da animação: a pose de quem joga e a cena que desenha o par (view).
        pose(dt, moving, speed) {
            const group = player.char.group, me = { x: group.position.x, y: group.position.y, z: group.position.z, yaw: group.rotation.y };
            const seen = partner();
            if (!pair) {
                if (!view) return;
                left -= dt / LET_GO;
                if (left <= 0 || !seen) { view = null; return; }
                const { other } = view, back = 1 - left;
                view = { ...view, me, weight: easeBetween(0, 1, left), other: {
                    x: mix(other.x, seen.x, back), y: mix(other.y, seen.y, back), z: mix(other.z, seen.z, back),
                    yaw: other.yaw + turn(other.yaw, seen.yaw) * back, motion: seen.motion, speed: undefined
                } };
            } else {
                const t = seconds(), other = { ...seen };
                if (slots) {
                    const { x, z, yaw, lift, walk } = slots[pair.leader ? 1 : 0];
                    Object.assign(other, { x, z, yaw, y: deck({ x, z }) + lift, motion: walk ? 'walk' : 'idle', speed });
                } else {
                    sway += ((moving ? SWING.size : 0) - sway) * (1 - Math.exp(-dt * 5));
                    phase += dt * SWING.turn * Math.min(1.3, speed / SWING.speed);
                    if (pair.leader) {
                        // Quem guia vê o par já no lugar dele, e não onde ele estava há um instante.
                        const slot = handSlot(me, -side()), settle = easeBetween(0, 0.57, t);
                        step(other, (slot.x - seen.x) * settle, (slot.z - seen.z) * settle);
                        Object.assign(other, { yaw: seen.yaw + turn(seen.yaw, slot.yaw) * settle, y: deck(other), motion: moving ? 'walk' : 'idle', speed });
                    }
                }
                const { x, y, z, yaw, motion } = other;
                view = { kind: pair.kind, leader: pair.leader, t, weight: 1, swing: Math.sin(phase) * sway, me, other: { x, y, z, yaw, motion, speed: other.speed } };
                const [from, to, every] = HEARTS[pair.kind];
                if (t >= from && t <= to && t - beat > every) {
                    beat = t;
                    fx.float({ x: (me.x + x) / 2, z: (me.z + z) / 2 }, '💗', 'heart', { y: me.y + 1.75 });
                }
            }
            poseCouple(player.char, view, me, view.other, view.leader);
        }
    };
}
