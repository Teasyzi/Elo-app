// Recanto do Elo · os peixes do lago (fishing.js): quem está nadando agora e para onde vai. Só as contas, sem desenho.
// Cada sombra é um peixe de verdade: a que chega na boia é a que sai da água, do tamanho que se vê.
// state: 'swim' passeando, 'come' indo para a boia, 'near' beliscando, 'hook' na linha, 'flee' fugindo, 'gone' fora da água.

import { RECANTO_FISH, baitAppeal, fishLives, inWater, openWater, pickFish } from '../../shared/recanto-fishing.js';

export const DEEP = 0.55; // até onde vai o fundo do lago (0 no meio, 1 na beira)
const { PI, abs, atan2, cos, exp, hypot, max, min, sin, sqrt } = Math;
const turn = (from, to) => atan2(sin(to - from), cos(to - from));

// Comprimento da sombra e do peixe na mão (metros), um pouco maiores do que de verdade para dar para ver.
export const shadowLength = cm => 0.34 + min(cm, 100) / 70 * 0.95;
export const fishLength = cm => (cm ? 0.17 + cm / 100 * 0.95 : 0.34);

// world: () => ({ night, season, place, together }), o que muda quem mora no lago.
export function createShoal({ water, world, random = Math.random, count = 6 }) {
    const between = (a, b) => a + random() * (b - a);
    const somewhere = deep => {
        const edge = deep ? DEEP - 0.1 : 0.72;
        for (let i = 0; i < 40; i++) {
            const a = random() * PI * 2, r = sqrt(random()) * edge, x = water.x + cos(a) * r * water.rx, z = water.z + sin(a) * r * water.rz;
            if (openWater(water, x, z, edge)) return { x, z };
        }
        return { x: water.x, z: water.z };
    };
    const wander = f => { f.state = 'swim'; f.speed = between(0.18, 0.42); f.goal = somewhere(f.deep); };
    // Um peixe novo no lugar deste. Aparece aos poucos (alpha).
    const renew = f => { Object.assign(f, pickFish(world(), random), { alpha: 0, wiggle: random() * 9 }); f.length = shadowLength(f.cm); wander(f); };
    const list = Array.from({ length: count }, () => { const f = { yaw: random() * 6 }; renew(f); return Object.assign(f, somewhere(f.deep)); });
    const flee = (f, speed = 2.2) => { f.state = 'flee'; f.speed = speed; f.goal = somewhere(f.deep); };
    const settled = f => fishLives(RECANTO_FISH.find(fish => fish.id === f.id), world());

    return {
        list,
        // bob: onde a boia está, para quem está indo até ela.
        update(dt, bob = null) {
            for (const f of list) {
                if (f.state === 'gone') continue;
                f.alpha += ((f.state === 'hook' ? 0.95 : f.state === 'swim' ? 0.5 : 0.85) - f.alpha) * (1 - exp(-dt * 3));
                if (f.state === 'hook') continue; // quem move é a luta
                if (bob && (f.state === 'come' || f.state === 'near')) f.goal = { x: bob.x, z: bob.z };
                const dx = f.goal.x - f.x, dz = f.goal.z - f.z, d = hypot(dx, dz), quick = f.state === 'flee' ? 9 : 3;
                if (f.state === 'swim' && d < 0.25) { if (settled(f)) wander(f); else renew(f); }
                else if (f.state === 'flee' && d < 0.3) { if (random() < 0.5) renew(f); else wander(f); }
                else if (f.state === 'come' && d < 0.16 + f.length * 0.55) f.state = 'near';
                f.yaw += max(-dt * quick, min(dt * quick, turn(f.yaw, atan2(dx, dz))));
                if (f.state === 'near') continue;
                // Vira nadando; de costas para onde vai, quase não anda, para não dar uma volta fora do lago.
                const step = min(f.speed * dt * (abs(turn(f.yaw, atan2(dx, dz))) > 1.2 ? 0.25 : 1), d);
                const x = f.x + sin(f.yaw) * step, z = f.z + cos(f.yaw) * step, edge = f.deep ? DEEP : 0.88, was = inWater(water, f.x, f.z), now = inWater(water, x, z);
                if (now < edge || now < was) { f.x = x; f.z = z; }
            }
        },
        // Um peixe vem até a boia: os que gostam da isca e os que estão perto têm mais chance. null: ninguém quis.
        call(bob, bait) {
            const deep = inWater(water, bob.x, bob.z) < DEEP;
            const ready = list.filter(f => f.state === 'swim').map(f => ({ f, w: baitAppeal(f, bait, deep) / (0.6 + hypot(f.x - bob.x, f.z - bob.z)) })).filter(({ w }) => w > 0);
            let left = random() * ready.reduce((sum, { w }) => sum + w, 0);
            const f = (ready.find(({ w }) => (left -= w) < 0) || ready[0])?.f;
            if (!f) return null;
            f.state = 'come'; f.speed = between(0.7, 1.05); f.goal = { x: bob.x, z: bob.z };
            return f;
        },
        hook(f) { f.state = 'hook'; },
        take(f) { f.state = 'gone'; },
        scare: flee,
        // A boia caiu na água: quem está muito perto se assusta.
        splash(x, z, r) { list.forEach(f => { if (f.state === 'swim' && hypot(f.x - x, f.z - z) < r) flee(f); }); },
        // Acabou o lance: quem estava na boia volta a passear, e entra um novo no lugar do que saiu.
        calm() { list.forEach(f => { if (f.state === 'gone') { renew(f); Object.assign(f, somewhere(f.deep)); } else if (['come', 'near', 'hook'].includes(f.state)) wander(f); }); }
    };
}
