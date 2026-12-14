// Pesca do Recanto (src/recanto/fishing.js): o que sai do lago, com a chance (weight), o tamanho em cm e as moedas.
// night: quantas vezes mais comum fica de noite. O limite de moedas por dia é o mesmo dos outros jogos (recanto-trio.js).
export const RECANTO_CATCH = [
    { id: 'lambari', name: 'Lambari', emoji: '🐟', model: 'FishLambari', size: [8, 15], prize: 15, weight: 30 },
    { id: 'acara', name: 'Acará', emoji: '🐠', model: 'FishAcara', size: [12, 22], prize: 20, weight: 22 },
    { id: 'tilapia', name: 'Tilápia', emoji: '🐟', model: 'FishTilapia', size: [18, 34], prize: 25, weight: 18 },
    { id: 'traira', name: 'Traíra', emoji: '🐟', model: 'FishTraira', size: [25, 45], prize: 30, weight: 12, night: 3 },
    { id: 'carpa', name: 'Carpa', emoji: '🐠', model: 'FishCarpa', size: [30, 60], prize: 40, weight: 9 },
    { id: 'dourado', name: 'Dourado', emoji: '🐠', model: 'FishDourado', size: [35, 70], prize: 60, weight: 3 },
    { id: 'bota', name: 'Bota velha', emoji: '🥾', model: 'FishBoot', prize: 5, weight: 4 },
    { id: 'concha', name: 'Concha dourada', emoji: '🐚', model: 'FishShell', prize: 80, weight: 2 }
];
// Segundos: espera até um peixe aparecer, o rastro até a boia, o tempo para puxar e a espera depois de perder um.
export const RECANTO_FISHING = { wait: [2.5, 8], trail: [1.4, 2.4], bite: 1.25, again: [1.5, 5] };

const weight = (fish, night, together) => fish.weight * (night ? fish.night || 1 : 1)
    * (together && fish.size && fish.weight <= 9 ? 1.2 : 1);
export const pickCatch = (night = false, random = Math.random, together = false) => {
    let left = random() * RECANTO_CATCH.reduce((sum, fish) => sum + weight(fish, night, together), 0);
    const found = RECANTO_CATCH.find(fish => (left -= weight(fish, night, together)) < 0) || RECANTO_CATCH[0];
    const grow = random() ** 1.6; // os grandes são mais raros
    return { ...found, cm: found.size ? Math.round(found.size[0] + (found.size[1] - found.size[0]) * grow) : 0, grow };
};

// Lago: elipse { x, z, rx, rz }. 0 no meio, 1 na beira.
export const inWater = (w, x, z) => Math.hypot((x - w.x) / w.rx, (z - w.z) / w.rz);

// Onde a boia cai: a água na frente da pessoa, ou o pedaço livre mais perto disso (fora do píer e do barco, boat: { x, z, r }).
// null se não há água ao alcance.
export const castSpot = (w, x, z, yaw) => {
    for (const turn of [0, 0.3, -0.3, 0.65, -0.65, 1.05, -1.05, 1.5, -1.5]) for (const far of [3.2, 2.7, 2.2, 1.7]) {
        const px = x + Math.sin(yaw + turn) * far, pz = z + Math.cos(yaw + turn) * far;
        if (inWater(w, px, pz) < 0.8 && !w.deck?.({ x: px, z: pz }) && !(w.boat && Math.hypot(px - w.boat.x, pz - w.boat.z) < w.boat.r)) return { x: px, z: pz };
    }
    return null;
};
