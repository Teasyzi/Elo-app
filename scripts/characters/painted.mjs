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
    viking: { base: 'hat' }, samurai: { base: 'hat' }, ninja: { base: 'hood', hides: ['beard'] }
};

// Os outros cortes são compartilhados por coleção (atelier.py). O catálogo dita os sufixos.
const hats = new Set('spacesuit swat farmer worker beach adventurer witch soldier wizard mushroom strawberry sunflower pumpkin santa winter pajama street varsity artist chef firefighter police aviator racer diver detective gaucho junina circus robot'.split(' '));
const visors = new Set(['diver', 'cyber']);
export const COLLECTION = {};
for (const { file, theme } of Object.values(RECANTO_SKINS)) {
    if (!Object.hasOwn(INDIVIDUAL, file)) {
        COLLECTION[file] = { base: hats.has(theme) ? 'hat' : '', hides: visors.has(theme) ? ['glasses'] : [] };
    }
}
export const PAINTED = { ...INDIVIDUAL, ...COLLECTION };
