import { RECANTO_SKINS } from '../../shared/recanto-skins.js';

// Skins modeladas e pintadas no Blender: scripts/blender/skins/<nome>.py, geradas por scripts/recanto-painted.mjs.
// base: o que vai embaixo da peça da cabeça ('' = o cabelo do avatar); hides: o que do rosto ela esconde.
export const INDIVIDUAL = {
    knight: { base: 'hood', hides: ['glasses'] },
    // Macacões de pelúcia (plush_kit.py): um modelo só, para os dois corpos.
    ...Object.fromEntries(['cat', 'bear', 'bunny', 'panda', 'frog', 'dino', 'fox', 'penguin', 'shark', 'cow', 'pig', 'chick', 'unicorn', 'dragon', 'bee'].map(name => [name, { base: 'hood' }])),
    // História e lendas (wear_kit.py). -m e -f: cada corpo tem a sua roupa.
    ...Object.fromEntries(['king', 'prince', 'medieval', 'greek', 'yukata', 'akai'].flatMap(name => [[`${name}-m`, name === 'medieval' ? { base: 'hat' } : {}], [`${name}-f`, {}]])),
    'pharaoh-m': { base: 'hood' }, 'pharaoh-f': { base: 'hood' },
    'pirate-m': { base: 'hat', hides: ['glasses'] }, 'pirate-f': { base: 'hat', hides: ['glasses'] }, 'cowboy-m': { base: 'hat' }, 'cowboy-f': { base: 'hat' },
    // Profissões, futuro e magia (gear_kit.py): cada um com o seu equipamento. O capacete fechado esconde o cabelo e a barba.
    spacesuit: { base: 'hood' }, racer: { base: 'hood', hides: ['glasses', 'beard'] }, diver: { base: 'hood', hides: ['glasses', 'beard'] },
    hero: { hides: ['glasses'] }, gamer: {}, cyber: { hides: ['glasses'] }, robot: { base: 'hood', hides: ['glasses', 'beard'] },
    'witch-m': { base: 'hat' }, 'witch-f': { base: 'hat' }, wizard: { base: 'hat' }, 'galaxy-m': {}, 'galaxy-f': {}, scifi: { base: 'hat' },
    viking: { base: 'hat' }, samurai: { base: 'hat' }, ninja: { base: 'hood', hides: ['beard'] }
};

// Os outros cortes são compartilhados por coleção (atelier.py). O catálogo dita os sufixos.
const hats = new Set('swat farmer worker beach adventurer soldier mushroom strawberry sunflower pumpkin santa winter pajama street varsity artist chef firefighter police aviator detective gaucho junina circus'.split(' '));
export const COLLECTION = {};
for (const { file, theme } of Object.values(RECANTO_SKINS)) {
    if (!Object.hasOwn(INDIVIDUAL, file)) {
        COLLECTION[file] = { base: hats.has(theme) ? 'hat' : '', hides: [] };
    }
}
// Moradores da Akai Ville (scripts/blender/villagers/<id>.py): vestem sempre a mesma roupa, que não vai para a loja.
export const VILLAGERS = { 'npc-lina': {}, 'npc-teo': { base: 'hat' }, 'npc-nami': { base: 'hat' }, 'npc-ivo': {}, 'npc-cora': {} };
export const PAINTED = { ...INDIVIDUAL, ...VILLAGERS, ...COLLECTION };
export const paintedFile = name => (name.startsWith('npc-') ? name : `skin-${name}`);
