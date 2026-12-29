// Móveis da casa que dão para usar: onde a pessoa senta ou deita, e as regras do sono.
// Tudo aqui é conta pura (sem three.js), para poder testar sem abrir o jogo.

// y: altura do assento ou do colchão, medida no modelo já posto na casa (m). z: onde fica o quadril, da parte de trás (−) para a frente (+) do móvel.
// at: um lugar por pessoa, da esquerda para a direita. bed: deita, com a cabeça para trás.
export const HOUSE_SEATS = {
    couch_small: { label: 'Sentar na poltrona', y: 0.47, z: 0.08, at: [0] },
    sofa_classic: { label: 'Sentar no sofá', y: 0.42, z: 0.04, at: [-0.4, 0.4] },
    couch_medium: { label: 'Sentar no sofá', y: 0.53, z: 0.14, at: [-0.46, 0.46] },
    couch_large: { label: 'Sentar no sofá', y: 0.49, z: 0.14, at: [-0.46, 0.46] },
    couch_l: { label: 'Sentar no sofá', y: 0.49, z: -0.3, at: [-0.4, 0.4] },
    chair: { label: 'Sentar na cadeira', y: 0.46, z: 0.03, at: [0] },
    chair2: { label: 'Sentar na cadeira', y: 0.51, z: 0.03, at: [0] },
    stool: { label: 'Sentar na banqueta', y: 0.65, z: 0, at: [0] },
    toilet: { label: 'Sentar no vaso', y: 0.48, z: 0.08, at: [0] },
    bed_single: { bed: true, y: 0.42, z: 0.15, at: [0] },
    bed_bunk: { bed: true, y: 1.14, z: 0.15, at: [0] },
    bed_double: { bed: true, y: 0.43, z: 0.15, at: [-0.3, 0.3] },
    bed_king: { bed: true, y: 0.48, z: 0.15, at: [-0.36, 0.36] }
};
const REACH = 0.7;  // até onde a pessoa alcança o móvel (m)
const AHEAD = 0.35; // o que está na frente dela conta como mais perto

// Lugares de um móvel posto no chão da casa. rot: para onde a pessoa olha (0 = z+).
export const seatSpots = (id, { x, z, r = 0 }) => {
    const seat = HOUSE_SEATS[id];
    if (!seat) return [];
    const rot = -r * Math.PI / 2, s = Math.sin(rot), c = Math.cos(rot);
    return seat.at.map(at => ({ x: x + at * c + seat.z * s, z: z - at * s + seat.z * c, rot }));
};

const toBox = (b, x, z) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
// Escolhe o móvel e o lugar. taken(lugar): o par já está ali. rivals: outros móveis com ação (o guarda-roupa).
// side: −1 ou 1 quando os dois estão em casa; cada um tem o seu lado. spot null = está ocupado.
export const pickSeat = (items, at, dir, taken, { rivals = [], side = 0 } = {}) => {
    const x = at.x + dir.x * AHEAD, z = at.z + dir.z * AHEAD;
    const rival = Math.min(...rivals.map(b => toBox(b, x, z)));
    const list = items.map(item => ({ item, reach: toBox(item, at.x, at.z), d: toBox(item, x, z) }))
        .filter(o => o.reach <= REACH && o.d <= rival).sort((a, b) => a.d - b.d || a.reach - b.reach);
    for (const { item } of list) {
        const free = item.spots.filter(s => !taken(s));
        const mine = side && item.spots.length > 1 ? item.spots[side < 0 ? 0 : 1] : null;
        const spot = free.includes(mine) ? mine
            : free.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
        if (spot) return { item, spot };
    }
    return list.length ? { item: list[0].item, spot: null } : null;
};

// ---------- Sono ----------
export const SLEEP_SECONDS = 6;
export const SLEEP_ENERGY = 50;               // dormindo uma pessoa; com os dois na mesma cama, enche
export const SLEEP_EVERY = 4 * 60 * 60 * 1000;
export const sleepWait = (slept, now, speed = 1) =>
    Math.min(SLEEP_EVERY / speed, Math.max(0, (Number(slept) || 0) + SLEEP_EVERY / speed - now));
export const sleepText = ms => {
    const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60);
    return [h ? `${h} h` : '', m % 60 ? `${m % 60} min` : ''].filter(Boolean).join(' ');
};

// Um descanso na cama. ready: tem sono para gastar e falta energia. Só conta o tempo que a pessoa fica deitada.
export const newRest = ready => ({ ready, t: 0, pair: 0, got: '', asleep: ready });
// Avança o descanso. Devolve 'half' (dormiu uma pessoa) ou 'full' (os dois juntos) na hora em que o sono rende.
// Quem dormiu e depois recebeu o par na cama completa o resto dormindo mais um pouco.
export const restStep = (rest, dt, together) => {
    if (!rest.ready) return '';
    rest.t += dt;
    rest.pair = together ? rest.pair + dt : 0;
    const before = rest.got;
    if (!rest.got && rest.t >= SLEEP_SECONDS) rest.got = together ? 'full' : 'half';
    else if (rest.got === 'half' && rest.pair >= SLEEP_SECONDS) rest.got = 'full';
    rest.asleep = !rest.got || (rest.got === 'half' && together);
    return rest.got === before ? '' : rest.got;
};
