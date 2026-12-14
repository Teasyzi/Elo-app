// Recanto do Elo · Akai Ville: o dia de cada morador (dado puro). Nada é sorteado: a hora do jogo diz onde cada um está e o
// que faz, igual em qualquer aparelho. Quem põe isso na tela é src/recanto/vila-moradores.js, que acha o caminho entre os lugares.

import { RECANTO_DAYLIGHT_FRACTION, RECANTO_DAY_MS, recantoDayFraction } from './recanto.js';

// Lugares, em coordenadas da vila. name: para dizer onde a pessoa está. at: onde ela para; face: para onde olha. seat: senta em
// [x, z] nesta altura (at fica na frente do assento). reach: dá para falar de mais longe (atrás do balcão da feira).
// Longe (1,9 m ou mais) da feira, do mural, do píer e dos outros pontos de ação, senão "Falar com…" toma o lugar de lá.
export const VILA_PLACES = {
    // Lina
    shop: { name: 'na floricultura', at: [-9.5, -7.6], face: [-10.2, -8.8] },
    bedSquare: { name: 'no canteiro da floricultura', at: [-7.5, -7.4], face: [-7.5, -6.4] },
    bedFair: { name: 'no canteiro da feira', at: [4.3, 6.5], face: [4.3, 7.5] },
    stallLina: { name: 'na feira', at: [9.95, 4.8], face: [7, 4.8], reach: 2.9 },
    forgeGift: { name: 'na ferraria', at: [-11.1, 7], face: [-12.7, 7.85] },
    // Téo
    oven: { name: 'no forno da padaria', at: [-13.75, -0.65], face: [-15, -0.65] },
    bakery: { name: 'na padaria', at: [-12.7, -4.5], face: [-11.2, -3.9] },
    stallTeo: { name: 'na feira', at: [9.95, -2.8], face: [7, -2.8], reach: 2.9 },
    innBread: { name: 'na estalagem', at: [-3.7, -4.5], face: [-2.6, -5.1] },
    // Nami
    lake: { name: 'na beira do lago', at: [-11.65, 10.1], face: [-11.2, 13.2], seat: [-11.6, 10.55, 0.345] },
    shore: { name: 'na beira do lago', at: [-15.2, 13.1], face: [-12.6, 14.2] },
    bakeryFish: { name: 'na padaria', at: [-11.2, -3.9], face: [-12.7, -4.5] },
    // Ivo
    anvil: { name: 'na ferraria', at: [-12.72, 7.85], face: [-12, 7.85] },
    bedForge: { name: 'no canteiro da ferraria', at: [-9.4, 7.3], face: [-9.4, 8.3] },
    firewood: { name: 'na fogueira da praça', at: [-1.05, 3.25], face: [0, 2] },
    fairEdge: { name: 'perto da feira', at: [4.7, -1.9], face: [8, -0.6] },
    // Cora
    porch: { name: 'na estalagem', at: [-2.9, -6.2], face: [-1.4, -5.6] },
    innDoor: { name: 'na estalagem', at: [-2.6, -5.1], face: [-3.7, -4.5] },
    well: { name: 'perto do poço', at: [2.7, -4.2], face: [1, -3] },
    forgeTea: { name: 'na ferraria', at: [-11.1, 7], face: [-12.7, 7.85] },
    stallTea: { name: 'na feira', at: [7.15, 5.4], face: [9.9, 4.8] },
    teaCora: { name: 'na mesa de chá da estalagem', at: [5.5, -6.5], face: [4.6, -7.4], seat: [5.093, -6.975, 0.46] },
    teaLina: { name: 'na mesa de chá da estalagem', at: [3.72, -6.72], face: [4.6, -7.4], seat: [3.957, -7.368, 0.46] },
    // Bancos da fogueira
    fireLina: { name: 'na fogueira da praça', at: [-2.15, 1.58], face: [0, 1.58], seat: [-2.7, 1.58, 0.49] },
    fireNami: { name: 'na fogueira da praça', at: [-2.15, 2.42], face: [0, 2.42], seat: [-2.7, 2.42, 0.49] },
    fireTeo: { name: 'na fogueira da praça', at: [2.15, 1.58], face: [0, 1.58], seat: [2.7, 1.58, 0.49] },
    fireCora: { name: 'na fogueira da praça', at: [2.15, 2.42], face: [0, 2.42], seat: [2.7, 2.42, 0.49] },
    fireIvo: { name: 'na fogueira da praça', at: [-0.42, -0.35], face: [-0.42, 2], seat: [-0.42, -0.9, 0.49] }
};

// Canteiros regados na rotina: [x, z] do meio.
export const VILA_BEDS = [[-7.5, -6.3], [4.3, 7.6], [-9.4, 8.4]];

const BREAD = { emoji: '🥖', color: '#d98a3a' }, FLOWERS = { emoji: '💐', color: '#f28bb0' }, FISH = { emoji: '🐟', color: '#7fa9c4' };
const LOGS = { emoji: '🪵', color: '#9a6a3f' }, TEA = { prop: 'tray' };

// [hora, lugar, o que faz lá, { carry: o que leva no caminho, run: vai correndo }]
export const VILLAGER_ROUTINE = {
    lina: [
        [5.4, 'shop', 'water'],
        [7.4, 'bedSquare', 'water'],
        [8.8, 'stallLina', 'sell', { carry: FLOWERS }],
        [12.6, 'bedFair', 'water'],
        [13.8, 'bedSquare', 'pick'],
        [15, 'teaLina', 'sit'],
        [16.8, 'forgeGift', 'visit', { carry: FLOWERS }],
        [18, 'shop', 'water'],
        [19.8, 'fireLina', 'sit']
    ],
    teo: [
        [5.2, 'oven', 'bake'],
        [7, 'innBread', 'visit', { carry: BREAD }],
        [8, 'oven', 'bake'],
        [9.6, 'stallTeo', 'sell', { carry: BREAD }],
        [12, 'oven', 'bake', { run: true }], // atrasado: o sino do meio-dia já tocou
        [13.6, 'stallTeo', 'sell', { carry: BREAD }],
        [16.4, 'bakery', 'wait'],
        [18, 'oven', 'bake', { run: true }],
        [19.6, 'fireTeo', 'sit', { carry: BREAD }]
    ],
    nami: [
        [5, 'lake', 'fish'],
        [10.4, 'shore', 'fish'],
        [13, 'lake', 'fish'],
        [16.4, 'bakeryFish', 'visit', { carry: FISH }],
        [17.8, 'shore', 'watch'],
        [20.2, 'fireNami', 'sit']
    ],
    ivo: [
        [3, 'bedForge', 'water'], // rega as flores da Lina escondido, enquanto os outros estão na fogueira
        [5, 'firewood', 'stoke', { carry: LOGS }],
        [6.4, 'anvil', 'hammer'],
        [12.2, 'fairEdge', 'fold'],
        [13.4, 'anvil', 'hammer'],
        [18, 'firewood', 'stoke', { carry: LOGS }],
        [19.4, 'fireIvo', 'sit']
    ],
    cora: [
        [5.5, 'porch', 'sweep'],
        [6.9, 'innDoor', 'wait'],
        [8, 'forgeTea', 'visit', { carry: TEA }],
        [9.4, 'porch', 'sweep'],
        [11, 'stallTea', 'visit', { carry: TEA }],
        [12.4, 'well', 'wait'],
        [13.4, 'porch', 'sweep'],
        [14.8, 'teaCora', 'sit', { carry: TEA }],
        [16.8, 'porch', 'sweep'],
        [18.6, 'fireCora', 'sit', { carry: TEA }]
    ]
};

// O relógio do jogo não anda sempre igual: o dia (6h às 18h) leva 15 minutos de verdade e a noite, 5.
const DAY = RECANTO_DAY_MS / 1000, LIGHT = DAY * RECANTO_DAYLIGHT_FRACTION;
export const secondsOfHour = hour => { const h = (hour - 6 + 24) % 24; return h < 12 ? h / 12 * LIGHT : LIGHT + (h - 12) / 12 * (DAY - LIGHT); };

// A parte do dia em que o morador está agora: { index, step, before, ago }. ago: há quantos segundos ela começou;
// before: a anterior, de onde ele saiu andando.
export const villagerStep = (id, now = Date.now()) => {
    const list = VILLAGER_ROUTINE[id], t = recantoDayFraction(now) * DAY, gone = step => (t - secondsOfHour(step[0]) + DAY) % DAY;
    let index = 0;
    for (let i = 1; i < list.length; i++) if (gone(list[i]) < gone(list[index])) index = i;
    return { index, step: list[index], before: list[(index + list.length - 1) % list.length], ago: gone(list[index]) };
};
// "na ferraria": onde encontrar o morador agora.
export const villagerPlace = (id, now) => VILA_PLACES[villagerStep(id, now).step[1]].name;
