// Recanto do Elo: converte o avatar do app (DiceBear avataaars ou o SVG antigo) na aparência
// do personagem 3D. Só é usado na primeira entrada; depois o personagem é independente.

import { eloPieces } from '../profile/avatar-options.js';

const hex = (value, fallback) => {
    const raw = Array.isArray(value) ? value[0] : value;
    if (typeof raw !== 'string' || !/^#?[0-9a-f]{6}$/i.test(raw.trim())) return fallback;
    return `#${raw.trim().replace(/^#/, '').toLowerCase()}`;
};
const first = value => (Array.isArray(value) ? value[0] : value) || '';

// topVariant (avataaars) → estilo de cabelo do jogo.
const HAIR_BY_TOP = {
    shortFlat: 'short', shortRound: 'short', shortWaved: 'short', shortCurly: 'curly', theCaesar: 'short',
    theCaesarAndSidePart: 'short', sides: 'short', shavedSides: 'short', frizzle: 'curly',
    longButNotTooLong: 'long', straight01: 'long', straight02: 'long', straightAndStrand: 'long', bigHair: 'long',
    miaWallace: 'long', curvy: 'long', shaggy: 'long', shaggyMullet: 'long', bob: 'bob',
    bun: 'bun', curly: 'curly', fro: 'afro', froBand: 'afro',
    dreads: 'dreads', dreads01: 'dreads', dreads02: 'dreads', frida: 'dreads',
    hat: 'hat', winterHat1: 'beanie', winterHat01: 'beanie', winterHat02: 'beanie', winterHat03: 'beanie', winterHat04: 'beanie',
    hijab: 'hijab', turban: 'turban',
    ponytail: 'ponytail', pigtails: 'pigtails', spaceBuns: 'bun', braids: 'braids', mohawk: 'mohawk', fade: 'quiff', cap: 'hat', capBack: 'hat'
};
// Peças desenhadas para o Elo → a mais parecida do jogo, que não tem brinco nem enfeite de cabeça.
const BEARD_BY_PIECE = { stubble: 'beardLight', goatee: 'goatee', chin: 'goatee', pencil: 'moustache', sideburns: 'none' };
const GLASSES_BY_PIECE = { hearts: 'heart', catEye: 'cat', aviator: 'aviator', square: 'square' };
const FACE_BY_DETAIL = {
    freckles: { freckles: 'many' }, blush: { blush: 'strong' }, frecklesBlush: { freckles: 'many', blush: 'strong' },
    mole: { mark: 'mole' }, cheekHeart: { mark: 'hearts' }, bandage: { mark: 'bandage' }
};
// Cabelos do avatar antigo (SVG manual).
const HAIR_BY_LEGACY = {
    spiky: 'short', short: 'short', mohawk: 'short', long: 'long', bangs: 'bob', curly: 'curly',
    afro: 'afro', braids: 'dreads', ponytail: 'bun'
};
const TOP_BY_CLOTHES = {
    blazerAndShirt: 'blazer', blazerAndSweater: 'blazer', collarAndSweater: 'sweater', hoodie: 'hoodie',
    overall: 'overall', graphicShirt: 'tshirt', shirtCrewNeck: 'tshirt', shirtScoopNeck: 'tshirt', shirtVNeck: 'tshirt'
};
const TOP_BY_LEGACY = { tshirt: 'tshirt', tank: 'tshirt', longsleeve: 'sweater', hoodie: 'hoodie', jacket: 'blazer', dress: 'dress' };

const EYES = new Set(['default', 'happy', 'closed', 'hearts', 'wink', 'surprised', 'squint']);
const eyesFrom = v => {
    const value = first(v);
    if (value === 'winkWacky') return 'wink';
    if (value === 'xDizzy' || value === 'cry' || value === 'eyeRoll' || value === 'side') return 'default';
    return EYES.has(value) ? value : 'default';
};
const mouthFrom = v => {
    const value = first(v);
    if (['screamOpen', 'disbelief', 'eating'].includes(value)) return 'open';
    if (['serious', 'concerned', 'sad', 'grimace'].includes(value)) return 'serious';
    if (value === 'tongue') return 'tongue';
    return 'smile';
};
const browStyleFrom = v => {
    const value = first(v);
    if (['sadConcerned','sadConcernedNatural','raisedExcited','raisedExcitedNatural'].includes(value)) return 'soft';
    if (['angry','angryNatural','flatNatural','frownNatural','unibrowNatural','upDown','upDownNatural'].includes(value)) return 'defined';
    return 'natural';
};

// Aparência padrão (também usada quando o avatar não define uma cor).
export const defaultRecantoLook = () => ({
    body: 'm', skin: '#edb98a', hair: 'short', hairColor: '#4a312c', eyes: 'default', mouth: 'smile',
    eyeColor: '#59402f', browStyle: 'natural', freckles: 'none', blush: 'soft',
    top: 'tshirt', topColor: '#3b82f6', pantsColor: '#334155', facialHair: 'none', facialHairColor: '#4a312c',
    glasses: 'none', glassesColor: '#1f2937'
});

export const lookFromAvatar = (character, body = 'm') => {
    const look = { ...defaultRecantoLook(), body: body === 'f' ? 'f' : 'm' };
    if (!character || typeof character !== 'object') return look;

    if (character.provider === 'dicebear') {
        const o = character.options || {}, elo = eloPieces(o);
        look.skin = hex(o.skinColor, look.skin);
        look.hairColor = hex(o.hairColor, look.hairColor);
        look.facialHairColor = hex(o.facialHairColor, look.hairColor);
        look.topColor = hex(o.clothesColor, look.topColor);
        look.glassesColor = hex(o.accessoriesColor, look.glassesColor);
        look.hair = String(o.topProbability) === '0' ? 'bald' : HAIR_BY_TOP[elo.topVariant || first(o.topVariant)] || look.hair;
        look.top = TOP_BY_CLOTHES[first(o.clothesVariant)] || look.top;
        look.eyes = eyesFrom(o.eyesVariant);
        look.browStyle = browStyleFrom(o.eyebrowsVariant);
        look.mouth = mouthFrom(o.mouthVariant);
        const beard = String(o.facialHairProbability) === '0' ? '' : first(o.facialHairVariant);
        look.facialHair = beard.startsWith('beard') ? (beard === 'beardLight' ? 'beardLight' : 'beard') : beard.startsWith('moustache') ? 'moustache' : 'none';
        look.facialHair = BEARD_BY_PIECE[elo.facialHairVariant] || look.facialHair;
        const acc = String(o.accessoriesProbability) === '0' ? '' : first(o.accessoriesVariant);
        look.glasses = acc === 'sunglasses' ? 'sunglasses' : acc === 'eyepatch' ? 'eyepatch' : acc && acc !== 'none' ? 'glasses' : 'none';
        look.glasses = GLASSES_BY_PIECE[elo.accessoriesVariant] || look.glasses;
        return Object.assign(look, FACE_BY_DETAIL[elo.detailVariant]);
    }

    // Avatar antigo (SVG manual).
    look.skin = hex(character.skin, look.skin);
    look.hairColor = hex(character.hairColor, look.hairColor);
    look.facialHairColor = look.hairColor;
    look.topColor = hex(character.shirtColor, look.topColor);
    look.pantsColor = hex(character.pantsColor, look.pantsColor);
    look.pantsCustom = !!character.pantsColor; // o avatar novo (DiceBear) não tem calça: fica a cor do modelo
    look.hair = HAIR_BY_LEGACY[character.hair] || look.hair;
    look.top = TOP_BY_LEGACY[character.shirt] || look.top;
    look.eyes = character.eyes === 'happy' ? 'happy' : character.eyes === 'big' ? 'surprised' : 'default';
    look.mouth = character.mouth === 'open' ? 'open' : 'smile';
    const acc = character.accessory;
    if (acc === 'glasses' || acc === 'sunglasses') look.glasses = acc;
    if (acc === 'beard') look.facialHair = 'beard';
    if (acc === 'mustache') look.facialHair = 'moustache';
    if (acc === 'cap') look.hair = 'hat';
    if (character.pants === 'skirt') look.top = look.top === 'dress' ? 'dress' : look.top;
    return look;
};
