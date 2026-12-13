// Recanto do Elo: catálogo do boneco próprio do jogo, usado pelo jogo e pelos scripts que geram os modelos
// (scripts/recanto-characters.mjs).

// Cabeças com versão de homem e de mulher (head-long-m, head-long-f…); as outras servem aos dois corpos.
export const ELO_HEADS_BY_BODY = new Set(['long', 'bun', 'halfUp', 'hat', 'beanie']);
export const ELO_HEADS = new Set([
    'short', 'bob', 'long', 'bun', 'curly', 'afro', 'dreads', 'bald', 'buzz', 'mohawk', 'spiky', 'quiff', 'side', 'wavy', 'ponytail', 'pigtails', 'braids',
    'fade', 'fadeCurls', 'flattop', 'combed', 'slick', 'messy', 'pixie', 'afroShort', 'balding', 'middle', 'mullet', 'shag', 'straight', 'bangs', 'longCurls', 'samurai', 'halfUp', 'cornrows', 'boxBraids',
    'hat', 'beanie', 'hijab', 'turban'
]);
// Roupas de cada corpo. O vestido só existe no feminino: no masculino vale a camiseta.
export const ELO_OUTFITS = { m: ['tshirt', 'hoodie', 'sweater', 'overall', 'blazer'], f: ['tshirt', 'hoodie', 'sweater', 'overall', 'blazer', 'dress'] };
export const ELO_BEARDS = new Set(['beard', 'beardLight', 'beardLong', 'goatee', 'moustache', 'handlebar']);
export const ELO_GLASSES = new Set(['glasses', 'wire', 'square', 'cat', 'sunglasses', 'aviator', 'heart', 'star', 'eyepatch']);

// Quadrado do rosto pintado, em metros, no espaço de desenho da cabeça (scripts/characters/rig.mjs).
export const ELO_FACE = { x: -0.24, y: 0.86, size: 0.48 };
