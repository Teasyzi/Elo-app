// Skins modeladas e pintadas no Blender: scripts/blender/skins/<nome>.py, geradas por scripts/recanto-painted.mjs.
// base: o que vai embaixo da peça da cabeça ('' = o cabelo do avatar); hides: o que do rosto ela esconde.
export const PAINTED = {
    knight: { base: 'hood', hides: ['glasses'] },
    // Macacões de pelúcia (plush_kit.py): um modelo só, para os dois corpos.
    ...Object.fromEntries(['cat', 'bear', 'bunny', 'panda', 'frog', 'dino', 'fox', 'penguin', 'shark', 'cow', 'pig', 'chick', 'unicorn', 'dragon', 'bee'].map(name => [name, { base: 'hood' }]))
};
