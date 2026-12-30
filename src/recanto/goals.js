// Recanto do Elo: os objetivos do começo, um por vez (o cartão e a seta ficam em guide.js).
// Tudo sai do próprio save: stats.goal é o número do objetivo de agora e stats.did conta o que o save não guarda (peixes,
// visita, pedido). Assim quem já joga começa no primeiro que ainda não fez.
import { RECANTO_CROPS } from '../../shared/recanto.js';
import { FIELD_LEVEL_PRICES, FIELD_MAX_LEVEL, RECANTO_BUILDINGS, fieldLevelSize } from '../../shared/recanto-farm.js';
import { WORM_KEY, catchList, fishOfKey } from '../../shared/recanto-fishing.js';
import { saleList, saleTotal } from '../../shared/recanto-sale.js';
import { recipeOf, recipesDone, stovePlaced } from '../../shared/recanto-cozinha.js';
import { invAdd } from './farm-model.js';

const FIRST = 9, WHEAT = RECANTO_CROPS.wheat, FISH = 2;
const num = n => n.toLocaleString('pt-BR');
const did = farm => farm.stats.did || 0;
const hearts = farm => Object.values(farm.vila?.f || {});
const seedsOf = farm => Object.entries(farm.inv).reduce((sum, [key, n]) => sum + (key.startsWith('seed:') ? n : 0), 0);
export const saleValue = farm => saleList(farm.inv).reduce((sum, item) => sum + saleTotal(farm.inv, item.key, item.n), 0);

// left(tile): quanto falta para colher, em ms (0 = pronto, Infinity = sem água). next: a próxima colheita, para o relógio.
export function fieldNow(farm, left) {
    const field = { cells: Number(fieldLevelSize(farm.field).split('×').reduce((a, b) => a * b)), planted: 0, thirsty: 0, ripe: 0, growing: 0, next: null, wheat: { n: 0, thirsty: 0, ripe: 0 } };
    Object.values(farm.tiles).forEach(tile => {
        if (!tile?.c) return;
        field.planted++;
        const ms = left(tile);
        if (tile.c === WHEAT.id) { field.wheat.n++; if (ms === Infinity) field.wheat.thirsty++; else if (ms <= 0) field.wheat.ripe++; }
        if (ms === Infinity) field.thirsty++;
        else {
            field[ms > 0 ? 'growing' : 'ripe']++;
            if (!field.next || ms < field.next.ms) field.next = { crop: tile.c, ms };
        }
    });
    return field;
}

// O que a loja deixa marcado enquanto o objetivo é plantar: só o que falta, e o que dá para pagar.
export const seedsMissing = farm => {
    const n = Math.min(FIRST - Object.values(farm.tiles).filter(tile => tile?.c).length - seedsOf(farm), Math.floor(farm.coins / WHEAT.seedPrice));
    return n > 0 ? { id: WHEAT.id, n } : null;
};
const basket = farm => catchList(farm.inv);
const plantStep = (farm, { field, water }) => {
    const missing = Math.max(0, FIRST - field.planted), seeds = seedsOf(farm), buy = Math.max(0, missing - seeds);
    if (missing && seeds) return { at: 'field', cell: 'empty', text: `Plante em cada quadrado. ${field.planted} de ${FIRST}.`, bar: field.planted / FIRST };
    if (missing && farm.coins >= WHEAT.seedPrice) {
        return { at: 'shop', text: field.planted ? `Faltam ${buy} sementes. Custam ${buy * WHEAT.seedPrice}.` : `Custam ${buy * WHEAT.seedPrice}. Ficam prontos em ${WHEAT.growMs / 60000} minutos.` };
    }
    if (water < 1) return { at: 'well', text: 'O regador está vazio. Encha no poço.' };
    return { at: 'field', cell: 'dry', text: `Agora regue cada pé. ${field.planted - field.thirsty} de ${FIRST}.`, bar: (field.planted - field.thirsty) / FIRST };
};
// Juntar moedas para comprar algo: a dica muda com o que a pessoa tem agora.
const saving = (farm, field, cost, ready, at) => {
    const bar = Math.min(1, farm.coins / cost), price = `Custa ${num(cost)}.`;
    if (farm.coins >= cost) return { at, text: ready, bar };
    if (saleValue(farm)) return { at: 'crate', text: `Venda o que você colheu e pescou. ${price}`, bar };
    if (field.ripe) return { at: 'field', cell: 'ripe', text: `Colha e venda. ${price}`, bar };
    if (field.growing) return { at: 'lake', text: `Pesque enquanto a plantação cresce. ${price}`, bar };
    return { at: 'shop', text: `Plante, colha e venda. ${price}`, bar };
};
const growField = level => ({
    e: '🏡', title: `Aumente a plantação para ${fieldLevelSize(level)}`,
    done: farm => farm.field >= level,
    step: (farm, { field }) => saving(farm, field, FIELD_LEVEL_PRICES[level - 1], 'Você já tem as moedas. Use a placa verde da plantação.', 'sign')
});

// done: já fez. known: já tinha feito antes de os objetivos existirem (o normal é o mesmo que done). skip: não vale para esta pessoa.
// event: o que trackGoal conta. step: o que fazer agora, { at: lugar, text, bar, title, cell: quais quadrados da plantação }.
export const GOALS = [
    { id: 'colher', e: '🌾', title: 'Colha a plantação', prize: { coins: 10 },
        done: (farm, { field }) => farm.stats.harvested >= FIRST || !field.planted,
        known: farm => farm.stats.harvested >= FIRST || farm.stats.earned > 0,
        step: (farm, { near, keys }) => {
            const n = Math.min(FIRST, farm.stats.harvested), there = n || near === 'field';
            return { at: 'field', cell: 'ripe', text: there ? `Aperte ${keys ? 'E' : 'o botão'} em cada pé. ${n} de ${FIRST}.` : keys ? 'Ande com W, A, S e D e siga a seta.' : 'Ela já está pronta. Siga a seta.', bar: n / FIRST };
        } },
    { id: 'vender', e: '📦', title: 'Venda na caixa', prize: { coins: 10 },
        done: farm => farm.stats.earned > 0,
        step: farm => { const value = saleValue(farm); return value ? { at: 'crate', text: `Sua colheita vale ${num(value)} moedas.` } : { at: 'field', text: 'Plante e colha para ter o que vender.' }; } },
    { id: 'plantar', e: '🌱', title: `Compre ${FIRST} trigos e plante`, prize: { coins: 10 },
        done: (farm, { field }) => field.planted - field.thirsty >= FIRST || (field.planted > 0 && !field.thirsty && !seedsOf(farm) && farm.coins < WHEAT.seedPrice),
        known: (farm, ctx) => farm.stats.harvested > FIRST || ctx.field.planted - ctx.field.thirsty >= FIRST,
        step: plantStep },
    { id: 'pescar', e: '🎣', title: 'Pesque 2 peixes', prize: { coins: 10 }, event: 'fish',
        done: farm => did(farm) >= FISH && !basket(farm).length,
        known: farm => Object.keys(farm.inv).some(fishOfKey),
        step: (farm, { field, keys }) => {
            const n = did(farm);
            if (n >= FISH) return { at: 'crate', title: 'Venda seus peixes na caixa', text: `Eles valem ${num(basket(farm).reduce((sum, fish) => sum + fish.sum, 0))} moedas.`, bar: 1 };
            return { at: 'lake', title: field.growing ? 'Enquanto cresce, pesque 2 peixes' : 'Pesque 2 peixes', text: n ? 'Muito bem! Falta 1 peixe.' : `Segure ${keys ? 'E' : 'o botão'} para lançar a linha.`, bar: n / FISH };
        } },
    { id: 'roupa', e: '👗', title: 'Troque de roupa', prize: { label: '1 roupa' },
        done: farm => !!farm.stats.gift || farm.skins.length > 0,
        step: (farm, { place, wardrobe }) => (wardrobe
            ? { at: place === 'house' ? 'wardrobe' : 'house', text: 'Abra o guarda-roupa da sua casa.' }
            : { at: 'house', text: 'Seu guarda-roupa está em Guardados. Coloque ele na casa.' }) },
    { id: 'ampliar', prize: { seeds: 4, label: '4 sementes' }, ...growField(1) },
    { id: 'vila', e: '🏮', title: 'Conheça Akai Ville', prize: { worms: 5, label: '5 minhocas' },
        done: farm => farm.vila?.t?.nami >= 0 || farm.vila?.f?.nami > 0,
        step: (farm, { place }) => ({ at: place === 'vila' ? 'nami' : 'gate', text: 'Fale com a Nami, perto do lago da vila.' }) },
    { id: 'visita', e: '💗', title: 'Visite a fazenda do seu amor', event: 'visit', skip: ctx => !ctx.partner, // sem par, ou o par ainda não abriu o Recanto
        done: farm => did(farm) > 0, known: farm => farm.stats.paired > 0,
        step: () => ({ at: 'portal', text: 'Atravesse o portal do coração.' }) },
    { id: 'pedido', e: '📋', title: 'Entregue um pedido do dia', event: 'order',
        done: farm => did(farm) > 0 || !!farm.daily?.c?.some(Boolean),
        step: () => ({ at: 'orders', text: 'Toque na prancheta, no alto da tela.' }) },
    { id: 'ampliar5', ...growField(2) },
    { id: 'coracao', e: '❤️', title: 'Ganhe um coração de um morador', done: farm => hearts(farm).some(n => n >= 1),
        step: (farm, { place }) => ({ at: place === 'vila' ? '' : 'gate', text: 'Converse todo dia e leve presentes.', bar: Math.min(1, Math.max(0, ...hearts(farm))) }) },
    { id: 'galinheiro', e: '🐔', title: 'Construa o galinheiro', done: farm => farm.builds.includes('galinheiro'),
        step: (farm, { field }) => saving(farm, field, RECANTO_BUILDINGS.galinheiro.price, 'Você já tem as moedas. Use a placa do galinheiro.', 'coop') }
];

// O primeiro pão vem antes da visita, sem número próprio: stats.goal de quem já joga conta os da lista. stats.pao = 1: já passou.
const [[, LOAF]] = recipeOf('pao').need, BEFORE = GOALS.findIndex(goal => goal.id === 'visita');
const stoveOf = farm => (stovePlaced(farm.plots) ? 'placed' : farm.furn?.oven > 0 ? 'stored' : '');
export const BREAD_GOAL = {
    id: 'pao', e: '🍞', title: 'Faça seu primeiro pão', prize: { coins: 10 }, skip: (_ctx, farm) => !stoveOf(farm),
    done: farm => recipesDone(farm.inv) > 0,
    step: (farm, { field: { wheat }, water, place }) => {
        if (stoveOf(farm) === 'stored') {
            return place === 'house' ? { at: '', text: 'Seu fogão está em Guardados. Escolha o lugar dele.', go: ['Abrir Guardados', 'recantoGuideStored()'] } : { at: 'house', text: 'Seu fogão está em Guardados. Coloque ele na casa.' };
        }
        const have = Math.floor(farm.inv[`crop:${WHEAT.id}`] || 0), bar = Math.min(1, have / LOAF), says = `Junte ${LOAF} trigos. ${have} de ${LOAF}.`;
        if (have >= LOAF) return { at: 'oven', text: `Você tem ${have} trigos. Use o fogão da sua casa.`, bar };
        if (have + wheat.n < LOAF) return farm.inv[`seed:${WHEAT.id}`] > 0 ? { at: 'field', cell: 'empty', text: `Plante trigo. ${says}`, bar } : { at: 'shop', text: `Compre sementes de trigo. ${says}`, bar };
        if (wheat.ripe) return { at: 'field', cell: 'ripe', text: `Colha o trigo. ${says}`, bar };
        if (wheat.thirsty) return water < 1 ? { at: 'well', text: 'O regador está vazio. Encha no poço.', bar } : { at: 'field', cell: 'dry', text: `Regue o trigo. ${says}`, bar };
        return { at: 'lake', text: `Pesque enquanto o trigo cresce. ${says}`, bar };
    }
};
const bread = farm => farm.stats.goal === BEFORE && !farm.stats.pao;
// O aviso de que o fogão cozinha é de quem já passou desse ponto e nunca cozinhou. Devolve onde está o fogão: 'placed', 'stored' ou '' (sem aviso).
export const cookNews = farm => (farm.stats.goal >= BEFORE && !bread(farm) && !recipesDone(farm.inv) ? stoveOf(farm) : '');

const current = farm => (bread(farm) ? BREAD_GOAL : GOALS[farm.stats.goal]);
const next = farm => { if (bread(farm)) farm.stats.pao = 1; else farm.stats.goal++; delete farm.stats.did; };

// Uma vez por fazenda: quem já jogava começa no primeiro que ainda não fez, sem prêmio pelos outros.
export function startGoals(farm, ctx) {
    if (Number.isInteger(farm.stats.goal)) return;
    farm.stats.goal = 0;
    for (let goal; (goal = current(farm)) && (goal.skip?.(ctx, farm) || (goal.known || goal.done)(farm, ctx));) next(farm);
}
export function trackGoal(farm, event) {
    if (current(farm)?.event === event) farm.stats.did = did(farm) + 1;
}
// Passa pelos que já foram feitos e entrega os prêmios. Devolve a lista deles.
export function advanceGoals(farm, ctx) {
    const list = [];
    for (let goal; (goal = current(farm));) {
        const skipped = goal.skip?.(ctx, farm);
        if (!skipped && !goal.done(farm, ctx)) break;
        next(farm);
        if (skipped) continue;
        farm.coins += goal.prize?.coins || 0;
        if (goal.prize?.seeds) invAdd(farm, `seed:${WHEAT.id}`, goal.prize.seeds);
        if (goal.prize?.worms) invAdd(farm, WORM_KEY, goal.prize.worms);
        list.push(goal);
    }
    return list;
}
const prizeText = prize => prize?.label || (prize?.coins ? `+${prize.coins} 🪙` : '');
export function goalView(farm, ctx) {
    const goal = current(farm);
    return goal ? { id: goal.id, e: goal.e, title: goal.title, prize: prizeText(goal.prize), at: '', bar: null, ...goal.step(farm, ctx) } : null;
}

// O que as moedas de agora vão comprar: aparece em "Como ganhar moedas".
export function moneyGoal(farm) {
    const have = farm.coins, field = { name: `plantação ${fieldLevelSize(farm.field + 1)}`, have, cost: FIELD_LEVEL_PRICES[farm.field] };
    if (farm.field >= 2 && !farm.builds.includes('galinheiro')) return { name: 'galinheiro', have, cost: RECANTO_BUILDINGS.galinheiro.price };
    return farm.field < FIELD_MAX_LEVEL ? field : null;
}

// Caminho em volta da cerca da plantação (ela só abre nas entradas). Devolve route(de, para, cerca): o próximo ponto para onde
// a seta aponta, ou null quando dá para ir direto. Guarda de que lado a pessoa está para a seta não ficar indo e voltando na entrada.
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const inBox = (p, { x0, x1, z0, z1 }, pad) => p.x > x0 - pad && p.x < x1 + pad && p.z > z0 - pad && p.z < z1 + pad;
const crosses = (a, b, { x0, x1, z0, z1 }, pad) => {
    let from = 0, to = 1;
    for (const [p, d, low, high] of [[a.x, b.x - a.x, x0 - pad, x1 + pad], [a.z, b.z - a.z, z0 - pad, z1 + pad]]) {
        if (Math.abs(d) < 1e-6) { if (p <= low || p >= high) return false; continue; }
        const t0 = (low - p) / d, t1 = (high - p) / d;
        from = Math.max(from, Math.min(t0, t1)); to = Math.min(to, Math.max(t0, t1));
    }
    return from < to;
};
// Por fora da cerca, passando por até duas quinas: { far: quanto anda, first: primeiro ponto }.
const around = (me, to, box) => {
    const pad = inBox(me, box, 0.3) ? 0 : 0.3;
    if (!crosses(me, to, box, pad)) return { far: dist(me, to), first: to };
    const corners = [[box.x0 - 0.8, box.z0 - 0.8], [box.x1 + 0.8, box.z0 - 0.8], [box.x0 - 0.8, box.z1 + 0.8], [box.x1 + 0.8, box.z1 + 0.8]].map(([x, z]) => ({ x, z }));
    let best = { far: Infinity, first: to };
    for (const a of corners) for (const b of corners) {
        const far = dist(me, a) + dist(a, b) + dist(b, to);
        if (far < best.far && !crosses(me, a, box, pad) && !crosses(a, b, box, 0.3) && !crosses(b, to, box, 0.3)) best = { far, first: dist(me, a) > 0.35 ? a : a === b ? to : b };
    }
    return best;
};
export const fenceRoute = () => {
    let fenced = false;
    return (me, to, box) => {
        fenced = inBox(me, box, fenced ? 0.45 : -0.3);
        const beside = (door, far) => ({ x: door.x - (door.side ? far : 0), z: door.z + (door.side ? 0 : far) });
        const target = inBox(to, box, 0);
        if (target && fenced) return null;
        if (!target && !fenced) { const { first } = around(me, to, box); return first === to ? null : first; }
        const [best] = box.doors.map(door => {
            const out = beside(door, 0.8), way = fenced ? { far: dist(me, door) + around(out, to, box).far, first: out } : around(me, out, box);
            return { door, first: way.first, far: way.far + (fenced ? 0 : dist(door, to)) };
        }).sort((a, b) => a.far - b.far);
        // Só entra de frente para a abertura.
        const { door } = best, ahead = !fenced && (door.side ? Math.abs(me.z - door.z) < 0.5 && me.x < door.x + 0.35 : Math.abs(me.x - door.x) < 0.5 && me.z > door.z - 0.35);
        return ahead ? beside(door, -0.6) : best.first;
    };
};
