// O caderno de receitas do fogão: o que cada ficha diz. Só texto e conta; a tela fica em stove.js.
import { RECANTO_CROPS, RECANTO_SEASONS } from '../../shared/recanto.js';
import { RECIPE_PRIZE, canCook, dishKey, dishOf, ingredientCount, ingredientInfo, recipeMade, recipeOf } from '../../shared/recanto-cozinha.js';

export const BOOK_PAGES = [['sempre', 'O ano todo'], ['estacao', 'Uma para cada estação'], ['bichos', 'Com bichos, pomar e queijeira']];
const HOUR = 3600000, BACK = ['na primavera', 'no verão', 'no outono', 'no inverno'];
// De onde vem o que não é colheita. go: o lugar que a seta aponta (GUIDE em game.js).
const FROM = {
    peixe: { from: 'Pesque no lago.', go: { place: 'lake', label: 'ao lago' } },
    'prod:egg': { from: 'Suas galinhas botam.', go: { place: 'coop', label: 'ao galinheiro' } },
    'prod:apple': { from: 'Da macieira do pomar.', go: { place: 'orchard', label: 'ao pomar' } },
    'prod:cheese': { from: 'Feito na queijeira, com leite.', go: { place: 'cheese', label: 'à queijeira' } }
};
const source = (key, season) => {
    if (FROM[key]) return FROM[key];
    const { growMs, seasons } = RECANTO_CROPS[key.slice(5)], wait = [0, 1, 2, 3].find(k => seasons.includes((season + k) % 4));
    const grows = `Cresce em ${growMs < HOUR ? `${growMs / 60000} min` : `${growMs / HOUR} h`}.`;
    return wait ? { from: `${grows} A semente volta ${BACK[(season + wait) % 4]}.`, go: null } : { from: grows, go: { place: 'field', label: 'à plantação' } };
};
export const recipeSeason = recipe => (recipe.season === undefined ? '' : RECANTO_SEASONS[recipe.season]);

// want: quantos a pessoa quer fazer. need: { key, name, emoji, n, have, ok, from }. go: para onde levar quando falta algo que dá para conseguir agora.
export function recipePage(inv, id, want, season) {
    const recipe = recipeOf(id), max = canCook(inv, id), n = Math.max(1, Math.min(want, max)), made = recipeMade(inv, id);
    const need = recipe.need.map(([key, each]) => {
        const { name, emoji } = ingredientInfo(key), have = ingredientCount(inv, key);
        return { key, name, emoji, n: each * n, have, ok: have >= each * n, from: source(key, season).from };
    });
    const go = max ? null : need.filter(i => !i.ok).map(i => source(i.key, season).go).find(Boolean) || null;
    const note = max ? (made ? 'Você já fez esta receita.' : `Primeira vez: ganha ${RECIPE_PRIZE} 🪙.`) : go ? '' : 'Dá para guardar a colheita na estação certa e cozinhar depois.';
    return { recipe, dish: dishOf(dishKey(id)), max, n, made, need, go, note };
}
