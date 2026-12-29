// Movimento dos gestos do casal: onde cada um fica em cada instante. Só contas, sem three.js.
// Os dois aparelhos partem do mesmo `start` ([quem convidou, quem aceitou]) e por isso desenham a mesma cena.
export const HAND_SPACING = 0.62;
export const PAIR_SECONDS = { hug: 4.6, kiss: 4.2 }; // dança e mãos dadas duram até alguém parar
export const DANCE_BEAT = 0.55;
export const DANCE_START = 0.8;             // já de mãos dadas, começa a primeira volta
export const DANCE_LOOP = DANCE_BEAT * 12;  // uma volta juntos (e um dos dois girando no fim)
const STEP_SPEED = 1.6;

export function easeBetween(from, to, value) {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
}
const between = (from, to, value) => Math.max(0, Math.min(1, (value - from) / (to - from)));
const turnTo = (from, to, t) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;

// loose: 0 de mãos dadas, 1 de mãos soltas. holder: quem apoia a mão no braço do par. spinner: quem gira nesta volta.
export function danceAt(t) {
    const round = Math.max(0, Math.floor((t - DANCE_START) / DANCE_LOOP)), at = t - DANCE_START - round * DANCE_LOOP;
    return {
        closed: easeBetween(0.05, 0.75, t),
        loose: easeBetween(3.75, 4.3, at) - easeBetween(5.7, 6.25, at),
        turn: between(0, 4.15, at) * Math.PI * 2,
        spin: easeBetween(4.15, 5.8, at) * Math.PI * 2,
        spinner: round % 2, holder: (at < 5 ? round : round + 1) % 2,
        beat: t / DANCE_BEAT
    };
}

// Quanto cada gesto está "fechado" (1) em cada instante; a pose dos braços usa os mesmos tempos.
export const hugAt = t => {
    const hold = easeBetween(0.75, 1.25, t) - easeBetween(3.35, 3.85, t);
    return { hold, sway: Math.sin((t - 1.2) * Math.PI / 0.9) * hold };
};
export const kissAt = t => ({
    hands: easeBetween(0.6, 1.0, t) - easeBetween(3.2, 3.6, t),
    kiss: easeBetween(1.25, 1.75, t) - easeBetween(2.65, 3.05, t)
});

// [quem convidou, quem aceitou], cada um com { x, z, lift, yaw, walk, speed }.
export function pairSlots(kind, start, t) {
    const [a, b] = start, dx = b.x - a.x, dz = b.z - a.z, distance = Math.hypot(dx, dz);
    const cx = a.x + dx / 2, cz = a.z + dz / 2, straight = distance > 0.05 ? Math.atan2(dx, dz) : a.yaw;
    let axis = straight, gap, side = 0, coming, going = false;
    const lift = [0, 0], spin = [0, 0];
    if (kind === 'hug') {
        const near = easeBetween(0.05, 1.0, t), away = easeBetween(3.6, 4.4, t);
        gap = distance + (0.31 - distance) * near + 0.5 * away;
        side = 0.095 * (near - away); // cada um um pouco para a própria esquerda: as cabeças não se cruzam
        axis += hugAt(t).sway * 0.03;
        coming = t < 0.85 && distance - 0.31; going = t > 3.75 && t < 4.35;
    } else if (kind === 'kiss') {
        gap = distance + (0.665 - distance) * easeBetween(0.05, 0.9, t) + 0.3 * easeBetween(3.3, 4.0, t);
        lift[0] = 0.035 * kissAt(t).kiss;
        coming = t < 0.75 && distance - 0.665; going = t > 3.35 && t < 3.95;
    } else {
        const dance = danceAt(t);
        gap = distance + (0.5 - distance) * dance.closed + 0.5 * dance.loose;
        axis += dance.turn;
        lift[0] = lift[1] = 0.02 * Math.abs(Math.sin(dance.beat * Math.PI)) * dance.closed;
        spin[dance.spinner] = dance.spin;
        coming = t < 0.65 && distance - 0.5;
    }
    const walk = t > 0.05 && Math.abs(coming || 0) > 0.24 || going, ux = Math.sin(axis), uz = Math.cos(axis);
    const face = easeBetween(0, 0.35, t);
    return [1, -1].map((sign, i) => ({
        x: cx + sign * (uz * side - ux * gap / 2),
        z: cz - sign * (ux * side + uz * gap / 2),
        lift: lift[i], walk, speed: STEP_SPEED,
        yaw: turnTo(start[i].yaw, axis + (i ? Math.PI : 0), face) + spin[i]
    }));
}

// Por onde cada um passa durante o gesto: serve para conferir se cabe no lugar. De mãos dadas, o jogo já anda desviando.
export function pairPath(kind, start) {
    const paths = [[], []];
    if (kind === 'hands') return paths;
    for (let t = 0, end = PAIR_SECONDS[kind] ?? DANCE_START + DANCE_LOOP; t < end + 0.05; t += 0.1) {
        pairSlots(kind, start, t).forEach(({ x, z }, i) => paths[i].push({ x, z }));
    }
    return paths;
}

export function handSlot(leader, side) {
    return {
        x: leader.x + Math.cos(leader.yaw) * side * HAND_SPACING,
        z: leader.z - Math.sin(leader.yaw) * side * HAND_SPACING,
        yaw: leader.yaw
    };
}
