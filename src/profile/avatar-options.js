// Opções, abas e cores do criador de personagem. Sem DOM, para os testes rodarem fora do navegador.

const enumField = values => ({ type: 'enum', values });

// O criador só usa este subconjunto do Avataaars. As opções ficam no app para o perfil
// abrir sem depender da API da DiceBear.
export const AVATAR_SCHEMA = {
    topVariant: enumField(['shortRound','shortWaved','shortFlat','shortCurly','bob','bun','curly','bigHair','longButNotTooLong','straight01','straight02','straightAndStrand','shaggy','shaggyMullet','sides','shavedSides','theCaesar','theCaesarAndSidePart','dreads','dreads01','dreads02','frida','frizzle','fro','froBand','hat','hijab','miaWallace','turban','winterHat1','winterHat02','winterHat03','winterHat04']),
    eyesVariant: enumField(['default','happy','closed','hearts','wink','winkWacky','surprised','squint','cry','eyeRoll','side','xDizzy']),
    eyebrowsVariant: enumField(['defaultNatural','default','raisedExcited','raisedExcitedNatural','sadConcerned','sadConcernedNatural','angry','angryNatural','flatNatural','frownNatural','unibrowNatural','upDown','upDownNatural']),
    mouthVariant: enumField(['smile','serious','concerned','sad','disbelief','eating','grimace','screamOpen','tongue','twinkle','vomit']),
    facialHairVariant: enumField(['beardLight','beardMedium','beardMajestic','moustacheFancy','moustacheMagnum']),
    clothesVariant: enumField(['shirtCrewNeck','shirtScoopNeck','shirtVNeck','hoodie','blazerAndShirt','blazerAndSweater','collarAndSweater','overall','graphicShirt']),
    clothesGraphicVariant: enumField(['bat','bear','cumbia','deer','diamond','hola','pizza','resist','skull','skullOutline']),
    accessoriesVariant: enumField(['prescription01','prescription02','round','wayfarers','sunglasses','eyepatch','kurt']),
    skinColor: { type: 'color' }, hairColor: { type: 'color' }, facialHairColor: { type: 'color' },
    clothesColor: { type: 'color' }, accessoriesColor: { type: 'color' }
};

export const AVATAR_SECTIONS = [
    { id: 'face', title: 'Rosto', icon: 'ph-smiley', note: 'Escolha olhos, sobrancelhas, boca e tom de pele.', keys: ['eyesVariant', 'eyebrowsVariant', 'mouthVariant'] },
    { id: 'appearance', title: 'Aparência', icon: 'ph-user', note: 'Mude o cabelo, a barba e os acessórios.', keys: ['topVariant', 'facialHairVariant', 'accessoriesVariant'] },
    { id: 'clothes', title: 'Roupas', icon: 'ph-t-shirt', note: 'Escolha a roupa, a estampa e as cores.', keys: ['clothesVariant', 'clothesGraphicVariant'] }
];

// Pares [nome, opções] de uma aba, no formato que o criador desenha.
export const sectionFields = section => section.keys
    .filter(key => AVATAR_SCHEMA[key])
    .map(key => [key, AVATAR_SCHEMA[key]]);

export const AVATAR_DEFAULT_COLORS = {
    skinColor: '#edb98a', hairColor: '#38221d', facialHairColor: '#38221d',
    clothesColor: '#6366f1', accessoriesColor: '#1f2937'
};

const HAIR_COLORS = ['#1c1917', '#38221d', '#4a312c', '#724133', '#a55728', '#b58143', '#d6b370', '#c93305', '#9ca3af', '#e8e1e1', '#ec4899', '#8b5cf6'];
const CLOTHES_COLORS = ['#111827', '#6b7280', '#f8fafc', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#7c2d12'];
export const AVATAR_COLOR_PRESETS = {
    skinColor: ['#ffdbb4', '#f8cfae', '#edb98a', '#d08b5b', '#c07a4a', '#ae5d29', '#8d5524', '#614335', '#4a2f22'],
    hairColor: HAIR_COLORS,
    facialHairColor: HAIR_COLORS.slice(0, 10),
    clothesColor: CLOTHES_COLORS,
    accessoriesColor: ['#1f2937', '#111827', '#78350f', '#be123c', '#3b82f6', '#8b5cf6', '#f8fafc']
};
export const randomAvatarColor = (key, random = Math.random) => {
    const colors = AVATAR_COLOR_PRESETS[key] || CLOTHES_COLORS;
    return colors[Math.floor(random() * colors.length)];
};

// O personagem só vai para a conta quando a pessoa mexeu nele e o criador carregou.
// Antes, salvar só o nome com o criador quebrado apagava cabelo, roupa e cores.
export const characterToSave = ({ changed, ready, config }) =>
    changed && ready && Object.keys(config?.options || {}).length ? config : null;
