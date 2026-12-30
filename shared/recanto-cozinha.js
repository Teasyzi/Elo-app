// Recanto do Elo · cozinha: as receitas do fogão, quanto cada prato vale e as contas de cozinhar.
// Cozinhar rende energia, não dinheiro: o prato dá o dobro da energia crua e vende só um pouco acima do que levou.
// O jogo e a fazenda ao vivo (recanto-live-farm.js) usam as mesmas regras.

import { RECANTO_CROPS } from './recanto.js';
import { productInfo } from './recanto-animals.js';
import { RECANTO_FISH, readCatch, takeCatch } from './recanto-fishing.js';

export const COOK_MAX = 5;      // pratos iguais de uma vez, com uma panela só
export const RECIPE_PRIZE = 10; // moedas na primeira vez de cada receita
const ENERGY = 2, GOOD = 1.25, PRICE = 1.1;
const ANY_FISH = 'peixe', FISH = { name: 'Peixe', emoji: '🐟', sellPrice: 20, energy: 7.5 }; // qualquer peixe do cesto soma o mesmo

// need: [chave, quantos]. page: em que parte do caderno fica. fem: "sopa caprichada".
// Receita nova entra sempre no fim: o caderno guarda cada uma pela ordem daqui (BOOK).
export const RECANTO_RECIPES = [
    { id: 'pao', name: 'Pão caseiro', emoji: '🍞', page: 'sempre', need: [['crop:wheat', 3]] },
    { id: 'geleia', name: 'Geleia de amora', fem: true, emoji: '🍇', page: 'sempre', need: [['crop:berries', 3]] },
    { id: 'bolinho', name: 'Bolinho de arroz', emoji: '🍙', page: 'sempre', need: [['crop:rice', 2]] },
    { id: 'peixe', name: 'Peixe empanado', emoji: '🍤', page: 'sempre', need: [[ANY_FISH, 1], ['crop:wheat', 2]] },
    { id: 'salada', name: 'Salada da horta', fem: true, emoji: '🥗', page: 'estacao', season: 0, need: [['crop:lettuce', 1], ['crop:carrot', 1]] },
    { id: 'macarrao', name: 'Macarrão ao molho', emoji: '🍝', page: 'estacao', season: 1, need: [['crop:wheat', 2], ['crop:tomato', 1]] },
    { id: 'sopa', name: 'Sopa de abóbora', fem: true, emoji: '🎃', page: 'estacao', season: 2, need: [['crop:pumpkin', 1], ['crop:carrot', 1]] },
    { id: 'risoto', name: 'Risoto de cogumelo', emoji: '🍄', page: 'estacao', season: 3, need: [['crop:rice', 2], ['crop:mushroom', 1]] },
    { id: 'omelete', name: 'Omelete', fem: true, emoji: '🍳', page: 'bichos', need: [['prod:egg', 2]] },
    { id: 'bolomilho', name: 'Bolo de milho', emoji: '🌽', page: 'bichos', need: [['crop:corn', 1], ['prod:egg', 1], ['crop:wheat', 1]] },
    { id: 'torta', name: 'Torta de maçã', fem: true, emoji: '🥧', page: 'bichos', need: [['prod:apple', 2], ['crop:wheat', 1]] },
    { id: 'pizza', name: 'Pizza', fem: true, emoji: '🍕', page: 'bichos', need: [['crop:wheat', 2], ['crop:tomato', 1], ['prod:cheese', 1]] }
];
export const recipeOf = id => RECANTO_RECIPES.find(recipe => recipe.id === id) || null;
export const ingredientInfo = key => (key === ANY_FISH ? FISH : key.startsWith('crop:') ? RECANTO_CROPS[key.slice(5)] : productInfo(key));

// ---------- Pratos ----------
// Ficam no inventário em "item:prato_<receita>", com "_bom" no caprichado. São "item:" porque as versões antigas do jogo
// guardam esses itens mesmo sem conhecer: abrir a fazenda num aparelho desatualizado não apaga a comida nem o caderno.
const DISH = /^item:prato_([a-z]{1,20})(_bom)?$/;
export const dishKey = (id, good = false) => `item:prato_${id}${good ? '_bom' : ''}`;
export const dishOf = key => {
    const [, id, good] = DISH.exec(key || '') || [], recipe = id && recipeOf(id);
    if (!recipe) return null;
    let energy = 0, worth = 0;
    for (const [item, n] of recipe.need) { const { energy: e, sellPrice } = ingredientInfo(item); energy += e * n * ENERGY; worth += sellPrice * n; }
    return {
        key, id, good: !!good, emoji: recipe.emoji, name: good ? `${recipe.name} caprichad${recipe.fem ? 'a' : 'o'}` : recipe.name,
        energy: Math.round(good ? energy * GOOD : energy), sellPrice: Math.round(worth * PRICE)
    };
};
const count = (inv, key) => Math.max(0, Math.floor(Number(inv?.[key]) || 0));
export const dishList = inv => Object.keys(inv || {}).map(key => ({ ...dishOf(key), n: count(inv, key) }))
    .filter(dish => dish.id && dish.n > 0).sort((a, b) => b.energy - a.energy || b.sellPrice - a.sellPrice);

// ---------- Ingredientes ----------
// Peixe: vale qualquer um do cesto; bota e concha não vão para a panela. Produto dourado também não: vale o dobro na caixa.
const basket = inv => RECANTO_FISH.map(({ id }) => ({ id, ...readCatch(inv, id) })).filter(fish => fish.n > 0);
export const ingredientCount = (inv, key) => (key === ANY_FISH ? basket(inv).reduce((sum, fish) => sum + fish.n, 0) : count(inv, key));
const spend = (inv, key, n) => {
    if (key === ANY_FISH) {
        // Um por vez, sempre o que vale menos.
        for (let i = 0; i < n; i++) takeCatch(inv, basket(inv).sort((a, b) => a.sum / a.n - b.sum / b.n)[0].id, 1);
        return;
    }
    const left = count(inv, key) - n;
    if (left > 0) inv[key] = left; else delete inv[key];
};
export const canCook = (inv, id) => { const recipe = recipeOf(id); return recipe ? Math.min(COOK_MAX, ...recipe.need.map(([key, n]) => Math.floor(ingredientCount(inv, key) / n))) : 0; };

// ---------- Caderno ----------
// Um número só: cada receita é uma casa em base 3 (0 nunca fez, 1 já fez, 2 já fez caprichado).
const BOOK = 'item:receitas';
export const recipeMade = (inv, id) => Math.floor(count(inv, BOOK) / 3 ** RECANTO_RECIPES.findIndex(recipe => recipe.id === id)) % 3;
export const recipesDone = inv => RECANTO_RECIPES.filter(({ id }) => recipeMade(inv, id)).length;

// Faz n pratos iguais. Sem tudo o que a receita pede, não gasta nada e devolve null.
export function cook(farm, id, n, good) {
    if (!Number.isInteger(n) || n < 1 || n > canCook(farm.inv, id)) return null;
    recipeOf(id).need.forEach(([key, each]) => spend(farm.inv, key, each * n));
    const key = dishKey(id, good), before = recipeMade(farm.inv, id), now = Math.max(before, good ? 2 : 1);
    farm.inv[key] = count(farm.inv, key) + n;
    if (now > before) farm.inv[BOOK] = count(farm.inv, BOOK) + (now - before) * 3 ** RECANTO_RECIPES.findIndex(recipe => recipe.id === id);
    const coins = before ? 0 : RECIPE_PRIZE;
    farm.coins += coins;
    return { key, n, first: !before, coins };
}

// Há um fogão colocado em alguma casa?
export const stovePlaced = plots => Object.values(plots || {}).some(plot => plot?.it?.some(item => item.i === 'oven'));
