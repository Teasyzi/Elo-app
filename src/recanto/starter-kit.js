// Recanto do Elo: o que toda pessoa ganha no começo. A casa já vem com quatro móveis, e a primeira roupa é presente.
// Quem já jogava recebe os móveis que faltam em "Guardados", com um aviso no jogo até colocar todos (gifts.js).
// Fica em stats: kit = 1 (já recebeu), news = móveis que ainda esperam em Guardados, gift = 1 (já escolheu a roupa).
import { RECANTO_FURNITURE } from '../../shared/recanto-house.js';
import { RECANTO_SKINS, RECANTO_WEAR_PARTS, recantoSkinRarity, recantoSkinsFor } from '../../shared/recanto-skins.js';

// Encostados na parede do fundo da casinha.
export const STARTER_KIT = [
    { i: 'fridge', x: 0, z: 0, r: 0 }, { i: 'oven', x: 2, z: 0, r: 0 },
    { i: 'bed_double', x: 5, z: 0, r: 0 }, { i: 'wardrobe', x: 9, z: 0, r: 0 }
];
const FIRST_OUTFITS = ['beach', 'casual-hoodie', 'pajama'];
const isBed = id => id.startsWith('bed_');

const allFurniture = farm => [
    ...Object.keys(farm.furn || {}).filter(id => farm.furn[id] > 0),
    ...Object.values(farm.plots || {}).flatMap(p => (p?.it || []).map(item => item.i))
];

// Põe em Guardados só o que a pessoa não tem (qualquer cama vale como cama), uma vez. Devolve o que chegou.
export function giveKit(farm) {
    if (farm.stats.kit) return [];
    const mine = allFurniture(farm);
    const missing = STARTER_KIT.map(item => item.i).filter(id => !mine.some(has => has === id || (isBed(id) && isBed(has))));
    missing.forEach(id => { farm.furn[id] = (farm.furn[id] || 0) + 1; });
    farm.stats.kit = 1;
    if (missing.length) farm.stats.news = missing;
    return missing;
}

// Os móveis do presente que ainda estão em Guardados. Colocou todos: o aviso acaba de vez.
export function kitToPlace(farm) {
    if (!farm.stats.news) return [];
    const left = farm.stats.news.filter(id => farm.furn[id] > 0);
    if (left.length) farm.stats.news = left; else delete farm.stats.news;
    return left;
}
export const forgetKit = farm => { delete farm.stats.news; };
// Onde o móvel aparece ao sair de Guardados: o de presente no lugar dele na casa pronta; os outros na frente da pessoa.
// Se ali não couber, no quadradinho livre mais perto. size: último x e z possíveis. fits(x, z). kit: o que é presente.
export function kitCell(kit, id, near, size, fits) {
    const wish = kit.find(item => item.i === id);
    if (wish && fits(wish.x, wish.z)) return { x: wish.x, z: wish.z };
    if (fits(near.x, near.z)) return near;
    let best = null, far = Infinity;
    for (let z = 0; z <= size.nz; z++) for (let x = 0; x <= size.nx; x++) {
        const d = Math.hypot(x - near.x, z - near.z);
        if (d < far && fits(x, z)) { best = { x, z }; far = d; }
    }
    return best || near;
}

// ---------- Primeira roupa ----------
export const firstOutfits = (body, skins = []) => {
    const cheap = recantoSkinsFor(body).filter(id => recantoSkinRarity(id) === 'comum').sort((a, b) => RECANTO_SKINS[a].price - RECANTO_SKINS[b].price);
    return [...new Set([...FIRST_OUTFITS.map(name => `${body}-${name}`), ...cheap])].filter(id => !skins.includes(id)).slice(0, 3);
};
const bodyOf = farm => (farm.look?.body === 'f' ? 'f' : 'm');
export const outfitWaiting = farm => !!farm.look && !farm.stats.gift && firstOutfits(bodyOf(farm), farm.skins).length > 0;
export function giveOutfit(farm, id) {
    if (!outfitWaiting(farm) || !firstOutfits(bodyOf(farm), farm.skins).includes(id)) return false;
    farm.skins = [...farm.skins, id];
    farm.look = { ...farm.look, wear: Object.fromEntries(RECANTO_WEAR_PARTS.map(part => [part, id])) };
    farm.stats.gift = 1;
    return true;
}

// Limpa em migrateFarmState o que o começo do jogo guarda em stats: o que está aqui em cima, o objetivo de agora e o do pão (goals.js) e o
// dia em que os pedidos vieram para a plantação pequena (small). seg: até onde a pessoa já viu o segredo do Recanto (segredo-roteiro.js);
// sur: o dia da última surpresa que ela recebeu (surpresa-regras.js).
const whole = value => Number.isInteger(value) && value >= 0;
export const cleanStart = stats => ({
    ...(stats?.kit ? { kit: 1 } : {}), ...(stats?.gift ? { gift: 1 } : {}),
    ...(whole(stats?.goal) ? { goal: stats.goal } : {}), ...(whole(stats?.did) ? { did: stats.did } : {}), ...(whole(stats?.small) ? { small: stats.small } : {}), ...(stats?.pao ? { pao: 1 } : {}),
    ...(whole(stats?.seg) && stats.seg > 0 && stats.seg <= 6 ? { seg: stats.seg } : {}), ...(whole(stats?.sur) ? { sur: stats.sur } : {}),
    ...(Array.isArray(stats?.news) && stats.news.length ? { news: [...new Set(stats.news.filter(id => RECANTO_FURNITURE[id]))].slice(0, STARTER_KIT.length) } : {})
});
