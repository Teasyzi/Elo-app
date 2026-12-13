// Skins do Recanto: catálogo e loja da semana. Compradas com moedas da fazenda (o Worker não participa).
//
// Cada tema existe para os dois corpos, com o mesmo preço e na mesma semana, para o casal poder combinar. Quem
// compra usa a skin inteira ou só algumas partes (cabeça, corpo, pernas, pés) no guarda-roupa da casa.
// Os modelos saem de scripts/recanto-painted.mjs. Cadastre o tema aqui e em scripts/blender/collections_elo.py.

import { DAY_MS, RECANTO_WEEK_OFFSET_MS, WEEK_MS, recantoWeekIndex } from './recanto.js';

export const RECANTO_SKIN_GROUPS = {
    festa: 'Festa e romance', fazenda: 'Fazenda e aventura', bichos: 'Bichinhos', fantasia: 'Fantasia', historia: 'História e lendas',
    trabalho: 'Profissões', brasil: 'Brasil e esporte', futuro: 'Futuro', estacoes: 'Datas e estações', rua: 'Dia a dia'
};

// [tema, grupo, nome (homem), nome (mulher), emoji, preço, emoji da mulher, modelos diferentes por corpo]
const THEMES = [
    ['king', 'historia', 'Rei', 'Rainha', '👑', 3000, '👑', 1],
    ['spacesuit', 'futuro', 'Astronauta', 'Astronauta', '🚀', 2500],
    ['swat', 'trabalho', 'Tático', 'Tática', '🛡️', 2000],
    ['farmer', 'fazenda', 'Fazendeiro', 'Fazendeira', '🌾', 1800, '🌾', 1],
    ['casual-hoodie', 'rua', 'Moletom', 'Moletom', '🧥', 1700],
    ['suit', 'festa', 'Elegante', 'Elegante', '🤵', 2600, '👔', 1],
    ['worker', 'trabalho', 'Construtor', 'Construtora', '🧰', 2000],
    ['beach', 'estacoes', 'Praiano', 'Praiana', '🏖️', 1600, '🏖️', 1],
    ['adventurer', 'fazenda', 'Aventureiro', 'Aventureira', '🧭', 2400],
    ['punk', 'rua', 'Roqueiro', 'Roqueira', '🎸', 2100, '🎸', 1],
    ['formal', 'festa', 'Gala', 'Festa', '🎩', 2200, '👗', 1],
    ['medieval', 'historia', 'Medieval', 'Medieval', '🏰', 2500, '🏰', 1],
    ['witch', 'fantasia', 'Bruxo', 'Bruxa', '🧙‍♂️', 2300, '🧙‍♀️', 1],
    ['scifi', 'futuro', 'Galáctico', 'Galáctica', '🛸', 2500],
    ['soldier', 'trabalho', 'Soldado', 'Soldado', '🎖️', 2000],
    ['cat', 'bichos', 'Gatinho', 'Gatinha', '🐱', 2200],
    ['bear', 'bichos', 'Ursinho', 'Ursinha', '🐻', 2200],
    ['bunny', 'bichos', 'Coelhinho', 'Coelhinha', '🐰', 2200],
    ['panda', 'bichos', 'Panda', 'Panda', '🐼', 2300],
    ['frog', 'bichos', 'Sapinho', 'Sapinha', '🐸', 2200],
    ['dino', 'bichos', 'Dinossauro', 'Dinossauro', '🦖', 2600],
    ['fox', 'bichos', 'Raposa', 'Raposa', '🦊', 2400],
    ['penguin', 'bichos', 'Pinguim', 'Pinguim', '🐧', 2300],
    ['shark', 'bichos', 'Tubarão', 'Tubarão', '🦈', 2500],
    ['cow', 'bichos', 'Vaquinha', 'Vaquinha', '🐮', 2100],
    ['pig', 'bichos', 'Porquinho', 'Porquinha', '🐷', 2000],
    ['chick', 'bichos', 'Pintinho', 'Pintinho', '🐥', 2000],
    ['unicorn', 'bichos', 'Unicórnio', 'Unicórnio', '🦄', 3000],
    ['dragon', 'bichos', 'Dragão', 'Dragão', '🐲', 3800],
    ['bee', 'bichos', 'Abelhinha', 'Abelhinha', '🐝', 2300],
    ['knight', 'historia', 'Cavaleiro', 'Cavaleira', '⚔️', 3400],
    ['viking', 'historia', 'Viking', 'Viking', '🪓', 2900],
    ['samurai', 'historia', 'Samurai', 'Samurai', '🗡️', 3400],
    ['ninja', 'historia', 'Ninja', 'Ninja', '🥷', 2600],
    ['pirate', 'historia', 'Pirata', 'Pirata', '🏴‍☠️', 2700, '🏴‍☠️', 1],
    ['cowboy', 'historia', 'Caubói', 'Vaqueira', '🤠', 2300, '🤠', 1],
    ['pharaoh', 'historia', 'Faraó', 'Rainha do Nilo', '🏺', 3300, '🏺', 1],
    ['greek', 'historia', 'Herói Grego', 'Deusa Grega', '🏛️', 2700, '🏛️', 1],
    ['yukata', 'historia', 'Yukata', 'Yukata', '🎆', 2600, '🎆', 1],
    ['akai', 'historia', 'Akai', 'Akai', '⛩️', 3800, '⛩️', 1],
    ['prince', 'historia', 'Príncipe', 'Princesa', '🤴', 3200, '👸', 1],
    ['wizard', 'fantasia', 'Mago das Estrelas', 'Maga das Estrelas', '🔮', 3300],
    ['vampire', 'fantasia', 'Vampiro', 'Vampira', '🧛‍♂️', 2800, '🧛‍♀️', 1],
    ['angel', 'fantasia', 'Anjo', 'Anjo', '😇', 3600, '😇', 1],
    ['devil', 'fantasia', 'Diabinho', 'Diabinha', '😈', 3400, '😈', 1],
    ['elf', 'fantasia', 'Elfo da Floresta', 'Elfa da Floresta', '🧝‍♂️', 3000, '🧝‍♀️', 1],
    ['fairy', 'fantasia', 'Fada das Flores', 'Fada das Flores', '🧚‍♂️', 3300, '🧚‍♀️', 1],
    ['ocean', 'fantasia', 'Tritão', 'Sereia', '🧜‍♂️', 3200, '🧜‍♀️', 1],
    ['mushroom', 'fazenda', 'Cogumelo', 'Cogumelo', '🍄', 2100, '🍄', 1],
    ['strawberry', 'fazenda', 'Morango', 'Morango', '🍓', 2000, '🍓', 1],
    ['sunflower', 'fazenda', 'Girassol', 'Girassol', '🌻', 2100],
    ['pumpkin', 'estacoes', 'Abóbora', 'Abóbora', '🎃', 2400],
    ['skeleton', 'estacoes', 'Esqueleto', 'Esqueleto', '💀', 2600],
    ['santa', 'estacoes', 'Noel', 'Mamãe Noel', '🎅', 2800, '🤶', 1],
    ['winter', 'estacoes', 'Neve', 'Neve', '❄️', 2200],
    ['pajama', 'rua', 'Pijama', 'Pijama', '😴', 1500],
    ['street', 'rua', 'Streetwear', 'Streetwear', '🧢', 1900],
    ['varsity', 'rua', 'Universitário', 'Universitária', '🎓', 1900, '🎓', 1],
    ['artist', 'trabalho', 'Pintor', 'Pintora', '🎨', 1900],
    ['chef', 'trabalho', 'Chef', 'Chef', '👨‍🍳', 1900, '👩‍🍳'],
    ['doctor', 'trabalho', 'Médico', 'Médica', '🩺', 1900],
    ['firefighter', 'trabalho', 'Bombeiro', 'Bombeira', '🚒', 2300],
    ['police', 'trabalho', 'Policial', 'Policial', '🚓', 2100],
    ['aviator', 'trabalho', 'Aviador', 'Aviadora', '✈️', 2500],
    ['racer', 'trabalho', 'Piloto', 'Pilota', '🏎️', 2700],
    ['diver', 'trabalho', 'Mergulhador', 'Mergulhadora', '🤿', 2200],
    ['detective', 'trabalho', 'Detetive', 'Detetive', '🕵️‍♂️', 2400, '🕵️‍♀️'],
    ['soccer', 'brasil', 'Craque', 'Craque', '⚽', 2000],
    ['basket', 'brasil', 'Basquete', 'Basquete', '🏀', 2000],
    ['gaucho', 'brasil', 'Gaúcho', 'Prenda', '🧉', 2400, '🧉', 1],
    ['junina', 'brasil', 'Festa Junina', 'Festa Junina', '🌽', 2000, '🌽', 1],
    ['carnaval', 'brasil', 'Carnaval', 'Carnaval', '🎭', 2900, '🎭', 1],
    ['wedding', 'festa', 'Noivo', 'Noiva', '💍', 3500, '👰‍♀️', 1],
    ['cupid', 'festa', 'Cupido', 'Cupido', '💘', 3000, '💘', 1],
    ['circus', 'festa', 'Mágico', 'Mágica', '🪄', 2500, '🪄', 1],
    ['hero', 'futuro', 'Super-herói', 'Super-heroína', '🦸‍♂️', 3000, '🦸‍♀️'],
    ['gamer', 'futuro', 'Gamer', 'Gamer', '🎮', 2800],
    ['cyber', 'futuro', 'Cyberpunk', 'Cyberpunk', '🌃', 3600],
    ['robot', 'futuro', 'Robô', 'Robô', '🤖', 3500],
    ['galaxy', 'futuro', 'Galáxia', 'Galáxia', '🌌', 4000, '🌌', 1]
];

// id → { body, theme, file, group, name, emoji, price }. `file`: o modelo (elo/skin-<file>.glb).
export const RECANTO_SKINS = Object.fromEntries(['m', 'f'].flatMap(body => THEMES.map(([theme, group, him, her, emoji, price, herEmoji = emoji, both]) => [`${body}-${theme}`, {
    body, theme, file: both ? `${theme}-${body}` : theme, group, name: body === 'f' ? her : him, emoji: body === 'f' ? herEmoji : emoji, price
}])));
export const RECANTO_SKIN_IDS = Object.keys(RECANTO_SKINS);
export const RECANTO_WEAR_PARTS = ['head', 'body', 'legs', 'feet'];
export const recantoSkinsFor = body => RECANTO_SKIN_IDS.filter(id => RECANTO_SKINS[id].body === body);
// Raridade: sai do preço e só muda a cor do cartão e do fundo na tela de skins.
export const RECANTO_SKIN_RARITIES = { comum: 'Comum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária' };
export const recantoSkinRarity = id => { const price = RECANTO_SKINS[id]?.price || 0; return price >= 3000 ? 'lendaria' : price >= 2500 ? 'epica' : price >= 2000 ? 'rara' : 'comum'; };

// ---------- Loja da semana ----------
// Toda segunda (00:00 de Brasília) entram RECANTO_SKIN_OFFERS temas, iguais para todo mundo.
export const RECANTO_SKIN_OFFERS = 6;
const COUNT = THEMES.length, STEP = [29, 31, 37].find(n => COUNT % n !== 0); // salta pela lista: a semana sai variada
const ORDER = Array.from({ length: COUNT }, (_, i) => THEMES[(i * STEP) % COUNT][0]);
const themesOfWeek = week => Array.from({ length: RECANTO_SKIN_OFFERS }, (_, i) => ORDER[(((week * RECANTO_SKIN_OFFERS + i) % COUNT) + COUNT) % COUNT]);
// Skins à venda nesta semana para um corpo.
export const recantoSkinOffers = (body, now = Date.now()) => themesOfWeek(recantoWeekIndex(now)).map(theme => `${body}-${theme}`);
// Em quantos dias a semana atual acaba (a loja troca).
export const recantoShopDaysLeft = (now = Date.now()) => Math.max(1, Math.ceil(((recantoWeekIndex(now) + 1) * WEEK_MS - RECANTO_WEEK_OFFSET_MS - now) / DAY_MS));
// Em quantos dias uma skin volta à loja (0 = está à venda agora).
export const recantoSkinBackInDays = (id, now = Date.now()) => {
    const skin = RECANTO_SKINS[id]; if (!skin) return null;
    const week = recantoWeekIndex(now);
    for (let ahead = 0; ahead <= COUNT; ahead++) if (themesOfWeek(week + ahead).includes(skin.theme)) return ahead ? recantoShopDaysLeft(now) + (ahead - 1) * 7 : 0;
    return null;
};
