// Recanto do Elo, bloco C5: animais da fazenda (regras puras, usadas pelo jogo e pela limpeza do save).
//
// Ciclo de cada animal: dar ração → depois de prodMs ele tem um produto pronto → coletar → dar ração de novo.
// Carinho (♥ 0–5): um carinho por dia sobe 1 ♥; cada dia sem carinho (depois do primeiro) desce 1 ♥.
// Quanto mais ♥, maior a chance do produto sair "dourado" (vale o dobro): ♥ × 10%.

const HOUR = 60 * 60 * 1000;

export const RECANTO_ANIMAL_HEARTS_MAX = 5;
export const RECANTO_GOLD_CHANCE_PER_HEART = 0.1;

export const RECANTO_FEED = { key: 'item:racao', name: 'Ração', emoji: '🌾', price: 6 };

export const RECANTO_ANIMALS = {
    chicken: { id: 'chicken', name: 'Galinha', emoji: '🐔', home: 'galinheiro', price: 400, max: 6, feed: 1, prodMs: 2 * HOUR, product: 'egg', height: 0.5 },
    cow: { id: 'cow', name: 'Vaca', emoji: '🐄', home: 'celeiro', price: 2500, max: 4, feed: 2, prodMs: 4 * HOUR, product: 'milk', height: 1.35 },
    alpaca: { id: 'alpaca', name: 'Alpaca', emoji: '🦙', home: 'celeiro', price: 3200, max: 4, feed: 2, prodMs: 6 * HOUR, product: 'wool', height: 1.55 }
};
export const RECANTO_ANIMAL_IDS = Object.keys(RECANTO_ANIMALS);

// Produtos: vão para o inventário como "prod:<id>" (e "prod:<id>_gold"), vendidos na caixa.
// energy > 0: dá para comer/beber.
export const RECANTO_PRODUCTS = {
    egg: { id: 'egg', name: 'Ovo', emoji: '🥚', sellPrice: 45, energy: 12 },
    milk: { id: 'milk', name: 'Leite', emoji: '🥛', sellPrice: 150, energy: 20 },
    wool: { id: 'wool', name: 'Lã', emoji: '🧶', sellPrice: 240, energy: 0 },
    // Feitos nas máquinas da oficina (bloco C6).
    mayo: { id: 'mayo', name: 'Maionese', emoji: '🫙', sellPrice: 140, energy: 10 },
    cheese: { id: 'cheese', name: 'Queijo', emoji: '🧀', sellPrice: 380, energy: 25 },
    cloth: { id: 'cloth', name: 'Tecido', emoji: '🧣', sellPrice: 620, energy: 0 },
    // Do pomar (recanto-perks.js).
    apple: { id: 'apple', name: 'Maçã', emoji: '🍎', sellPrice: 40, energy: 10 },
    orange: { id: 'orange', name: 'Laranja', emoji: '🍊', sellPrice: 40, energy: 10 },
    cherry: { id: 'cherry', name: 'Cereja', emoji: '🍒', sellPrice: 40, energy: 10 },
    pear: { id: 'pear', name: 'Pera', emoji: '🍐', sellPrice: 40, energy: 10 }
};
export const productInfo = key => {
    const raw = String(key || '').replace(/^prod:/, '');
    const gold = raw.endsWith('_gold');
    const p = RECANTO_PRODUCTS[gold ? raw.slice(0, -5) : raw];
    if (!p) return null;
    return gold
        ? { ...p, key: `prod:${raw}`, gold: true, name: `${p.name} dourado`, sellPrice: p.sellPrice * 2, energy: Math.round(p.energy * 1.5) }
        : { ...p, key: `prod:${raw}`, gold: false };
};

// Onde cada casa de animal deixa eles andarem (retângulos no mundo) e onde fica a placa.
// Pega-pega das galinhas (src/recanto/chicken-chase.js): segundos e moedas por galinha.
export const RECANTO_CHASE = { seconds: 60, prize: 20 };

export const RECANTO_ANIMAL_AREAS = {
    galinheiro: { x0: -20.6, x1: -15.8, z0: 0.8, z1: 5.6, avoid: { x0: -21, x1: -18.2, z0: 0.8, z1: 3.2 }, sign: { x: -14.4, z: 4.6 } },
    celeiro: { x0: 7.4, x1: 16.6, z0: -17.6, z1: -12.4, sign: { x: 9.8, z: -10.9 } }
};

const NAMES = {
    chicken: ['Pipoca', 'Cocada', 'Pintada', 'Gema', 'Paçoca', 'Canjica', 'Farofa', 'Quindim', 'Pimenta', 'Dondoca', 'Cacau', 'Polenta'],
    cow: ['Mimosa', 'Estrela', 'Malhada', 'Bonina', 'Pitanga', 'Jabuticaba', 'Margarida', 'Amora', 'Princesa', 'Brigadeiro'],
    alpaca: ['Nuvem', 'Algodão', 'Fofura', 'Caramelo', 'Pompom', 'Marshmallow', 'Lua', 'Floquinho', 'Mel', 'Cafuné']
};
export const animalName = (species, taken = []) => {
    const list = NAMES[species] || ['Bichinho'];
    return list.find(n => !taken.includes(n)) || `${list[0]} ${taken.length + 1}`;
};
// Nome escolhido pelo jogador: até 14 letras (um emoji vale uma), sem quebras nem espaços repetidos.
// O save e o Worker guardam no máximo 20 unidades; o laço evita cortar um emoji ao meio.
export const RECANTO_ANIMAL_NAME_MAX = 14;
export const cleanAnimalName = v => {
    const chars = [...(typeof v === 'string' ? v : '').replace(/\s+/g, ' ').replace(/[\p{Cc}\p{Cf}]/gu, '').trim()].slice(0, RECANTO_ANIMAL_NAME_MAX);
    while (chars.join('').length > 20) chars.pop();
    return chars.join('').trim();
};
// Dois animais não podem ter o mesmo nome, nem de espécies diferentes: a visita e o Worker acham o animal pelo nome.
export const animalNameTaken = (name, animals, except = null) => (animals || []).some(a => a !== except && a.n.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'));
// Sugestão sorteada entre os nomes livres da espécie (o dado do painel).
export const suggestAnimalName = (species, animals, current = '') => {
    const free = (NAMES[species] || []).filter(n => n !== current && !animalNameTaken(n, animals));
    return free.length ? free[Math.floor(Math.random() * free.length)] : animalName(species, (animals || []).map(a => a.n));
};

// Personalidade: sorteada na compra e guardada em `t`. Sem ela (animais antigos), sai do nome.
export const RECANTO_ANIMAL_TRAITS = ['curious', 'playful', 'affectionate', 'calm'];

// ♥ de hoje, contando os dias sem carinho (dia = dia dos pedidos, 00:00 de Brasília).
export const animalHearts = (a, today) => {
    const h = Math.max(0, Math.min(RECANTO_ANIMAL_HEARTS_MAX, a?.h | 0));
    if (!a?.p) return h;
    const missed = Math.max(0, today - a.p - 1);
    return Math.max(0, h - missed);
};

// 0..1 até o produto ficar pronto; -1 = com fome (sem ração).
export const animalProgress = (a, now, speed = 1) => {
    const def = RECANTO_ANIMALS[a?.s];
    if (!def || !a.f) return -1;
    return Math.max(0, Math.min(1, ((now - a.f) * speed) / def.prodMs));
};

export const RECANTO_MAX_ANIMALS = RECANTO_ANIMAL_IDS.reduce((s, id) => s + RECANTO_ANIMALS[id].max, 0);

// Limpa a lista de animais do save.
export const cleanAnimals = raw => {
    const out = [];
    const count = {};
    (Array.isArray(raw) ? raw : []).forEach(a => {
        const def = a && RECANTO_ANIMALS[a.s];
        if (!def) return;
        count[a.s] = (count[a.s] || 0) + 1;
        if (count[a.s] > def.max) return;
        out.push({
            s: a.s,
            n: typeof a.n === 'string' && a.n ? a.n.slice(0, 20) : animalName(a.s, out.map(o => o.n)),
            h: Math.max(0, Math.min(RECANTO_ANIMAL_HEARTS_MAX, a.h | 0)),
            f: Number.isFinite(a.f) && a.f > 0 ? a.f : 0,
            p: Number.isInteger(a.p) && a.p > 0 ? a.p : 0,
            ...(RECANTO_ANIMAL_TRAITS.includes(a.t) ? { t: a.t } : {})
        });
    });
    return out;
};
