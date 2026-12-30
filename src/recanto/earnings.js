// Recanto do Elo: as contas do painel "Como ganhar moedas" (earn-panel.js). Os números saem das regras do jogo e do save.
import { RECANTO_CROPS, recantoSeedsForSeason } from '../../shared/recanto.js';
import { RECANTO_BUILDINGS, fieldLevelSize } from '../../shared/recanto-farm.js';
import { RECANTO_ANIMALS, productInfo } from '../../shared/recanto-animals.js';
import { fishValue, pickFish } from '../../shared/recanto-fishing.js';

const HOUR = 3600000, num = n => n.toLocaleString('pt-BR');
const time = ms => (ms < HOUR ? `${ms / 60000} min` : `${ms / HOUR} h`);
const plural = name => (/z$/.test(name) ? `${name}es` : `${name}s`);
const profit = crop => crop.sellPrice - crop.seedPrice;

// Quanto rende um peixe, em média. Sorteio com semente fixa: o número não muda entre uma abertura e outra.
export const averageFish = world => {
    let seed = 7, sum = 0;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, times = 600;
    for (let i = 0; i < times; i++) sum += fishValue(pickFish(world, random));
    return Math.round(sum / times / 5) * 5;
};
const cropLine = (id, cells, first) => {
    const crop = RECANTO_CROPS[id];
    return `${cells} ${plural(crop.name.toLowerCase())}: ${first ? 'lucro de ' : ''}${num(cells * profit(crop))} em ${time(crop.growMs)}.`;
};

export function waysToEarn(farm, { season, night = false, orders }) {
    const cells = fieldLevelSize(farm.field).split('×').reduce((a, b) => a * b);
    const best = recantoSeedsForSeason(season).filter(id => !RECANTO_CROPS[id].starter && RECANTO_CROPS[id].growMs <= 5 * HOUR)
        .sort((a, b) => profit(RECANTO_CROPS[b]) / RECANTO_CROPS[b].growMs - profit(RECANTO_CROPS[a]) / RECANTO_CROPS[a].growMs)[0];
    const open = orders.filter((_, i) => !farm.daily?.c?.[i]), pay = open.reduce((sum, order) => sum + order.reward, 0);
    const hen = RECANTO_ANIMALS.chicken, coop = farm.builds.includes('galinheiro');
    return [
        { id: 'fish', e: '🎣', title: 'Pescar', text: `Cerca de ${averageFish({ season, night, place: 'farm' })} por peixe. Dá para fazer agora.`, at: 'lake' },
        { id: 'plant', e: '🌾', title: 'Plantar', text: [cropLine('wheat', cells, true), best && cropLine(best, cells)].filter(Boolean).join(' '), at: 'shop' },
        { id: 'orders', e: '📋', title: 'Pedidos do dia', at: open.length ? 'orders' : null,
            text: !open.length ? 'Você já entregou os de hoje. Amanhã tem mais.' : open.length === orders.length ? `Os três de hoje pagam ${num(pay)}.` : `Os que faltam hoje pagam ${num(pay)}.` },
        { id: 'fair', e: '🏮', title: 'Feira de Akai Ville', text: 'Paga mais por três colheitas e três peixes, que mudam todo dia.', at: 'fair' },
        { id: 'hens', e: '🐔', title: 'Galinhas', text: `Um ovo de ${productInfo(`prod:${hen.product}`).sellPrice} a cada ${time(hen.prodMs)}, para cada galinha.`,
            at: coop ? 'coop' : null, note: coop ? '' : `Galinheiro: ${num(RECANTO_BUILDINGS.galinheiro.price)}` },
        { id: 'mail', e: '💗', title: 'Presentes do par', text: 'A colheita que seu par deixa no correio também pode ser vendida.', at: farm.mail?.length ? 'mail' : null, note: farm.mail?.length ? '' : 'No correio' }
    ];
}
