// Skins modeladas e pintadas no Blender: scripts/blender/skins/<nome>.py, geradas por scripts/recanto-painted.mjs.
// base: o que vai embaixo da peça da cabeça ('' = o cabelo do avatar); hides: o que do rosto ela esconde.
export const PAINTED = {
    knight: { base: 'hood', hides: ['glasses'] },
    // Macacões de pelúcia (plush_kit.py): um modelo só, para os dois corpos.
    ...Object.fromEntries(['cat', 'bear', 'bunny', 'panda', 'frog', 'dino', 'fox', 'penguin', 'shark', 'cow', 'pig', 'chick', 'unicorn', 'dragon', 'bee'].map(name => [name, { base: 'hood' }])),
    // História e lendas (wear_kit.py). -m e -f: cada corpo tem a sua roupa.
    ...Object.fromEntries(['king', 'prince', 'medieval', 'greek', 'yukata', 'akai'].flatMap(name => [[`${name}-m`, name === 'medieval' ? { base: 'hat' } : {}], [`${name}-f`, {}]])),
    'pharaoh-m': { base: 'hood' }, 'pharaoh-f': { base: 'hood' },
    'pirate-m': { base: 'hat', hides: ['glasses'] }, 'pirate-f': { base: 'hat', hides: ['glasses'] }, 'cowboy-m': { base: 'hat' }, 'cowboy-f': { base: 'hat' },
    viking: { base: 'hat' }, samurai: { base: 'hat' }, ninja: { base: 'hood', hides: ['beard'] }
};
