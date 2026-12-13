// Recanto do Elo: tudo o que dá para mudar no personagem (guarda-roupa, aba "Personagem"), a limpeza do visual
// salvo e o sorteio. Só dados e contas: quem desenha é character-elo.js (peças e cores) e face-elo.js (rosto).

import { defaultRecantoLook } from './appearance.js';
import { ELO_BEARDS, ELO_GLASSES, ELO_HEADS, ELO_OUTFITS } from './elo-catalog.js';

const HAIR_COLORS = [
    ['#1f1a1c', 'Preto'], ['#38221d', 'Castanho-escuro'], ['#4a312c', 'Castanho'], ['#7a4a2e', 'Castanho-claro'], ['#a0522d', 'Ruivo'], ['#d06a2c', 'Laranja'],
    ['#d9a441', 'Loiro'], ['#efdcae', 'Platinado'], ['#9aa0a8', 'Grisalho'], ['#f4f1ec', 'Branco'], ['#c62f3d', 'Vermelho'], ['#ec5f9c', 'Rosa'], ['#8d55d8', 'Roxo'], ['#3f74e0', 'Azul'], ['#35a673', 'Verde']
];
const CLOTHES_COLORS = [
    ['#f4f1ec', 'Branco'], ['#9aa3b2', 'Cinza'], ['#2b2f3a', 'Preto'], ['#3b82f6', 'Azul'], ['#1e3a6e', 'Azul-marinho'], ['#35b6c9', 'Turquesa'], ['#2f9e5f', 'Verde'], ['#7b8f3c', 'Oliva'],
    ['#f2c230', 'Amarelo'], ['#f08a34', 'Laranja'], ['#d93b3f', 'Vermelho'], ['#8c2f45', 'Vinho'], ['#f27ba8', 'Rosa'], ['#8b5cf6', 'Roxo'], ['#b89470', 'Bege'], ['#7a4a2e', 'Marrom']
];
const LIPS = [['', 'Sem batom'], ['#d8475a', 'Vermelho'], ['#e87492', 'Rosa'], ['#b5485f', 'Vinho'], ['#c97a5e', 'Nude'], ['#8b3a86', 'Roxo']];
const SHADOWS = [['', 'Sem sombra'], ['#e58bb0', 'Rosa'], ['#a77be0', 'Lilás'], ['#5fa8e8', 'Azul'], ['#58b98c', 'Verde'], ['#c98a4a', 'Bronze'], ['#e0b640', 'Dourada']];
const FEMALE = look => look.body === 'f';

// Cada campo: id no visual, título, opções e como mostrar: 'cards' (com foto), 'color' (bolinhas e cor livre) ou nada (botões).
// `only` esconde o campo quando ele não faz diferença. Numa lista grande, o terceiro valor da opção abre um grupo.
export const LOOK_SECTIONS = [
    { id: 'hair', label: 'Cabelo', view: 'face', fields: [
        { key: 'hairColor', title: 'Cor do cabelo', as: 'color', options: HAIR_COLORS, only: look => !['bald', 'hijab'].includes(look.hair) },
        { key: 'hair', title: 'Cabelo', as: 'cards', options: [
            ['fade', 'Degradê', 'Curtos'], ['fadeCurls', 'Cachos com degradê'], ['slick', 'Para trás'], ['combed', 'Social'], ['short', 'Curto'], ['messy', 'Bagunçado'], ['side', 'Franja de lado'], ['middle', 'Risca no meio'], ['pixie', 'Joãozinho'],
            ['quiff', 'Topete'], ['spiky', 'Espetado'], ['mohawk', 'Moicano'], ['buzz', 'Raspado'], ['balding', 'Calvo em cima'], ['bald', 'Careca'],
            ['curly', 'Cacheado', 'Cacheados, crespos e trançados'], ['longCurls', 'Cacheado comprido'], ['afroShort', 'Black baixo'], ['afro', 'Black power'], ['flattop', 'Topo reto'], ['cornrows', 'Nagô'], ['boxBraids', 'Box braids'], ['dreads', 'Dreads'], ['braids', 'Duas tranças'],
            ['bob', 'Chanel', 'Médios e compridos'], ['mullet', 'Mullet'], ['shag', 'Ondulado médio'], ['straight', 'Liso repartido'], ['bangs', 'Franja reta'], ['long', 'Comprido'], ['wavy', 'Ondulado'],
            ['samurai', 'Coque samurai', 'Presos'], ['bun', 'Coque'], ['halfUp', 'Meio preso'], ['ponytail', 'Rabo de cavalo'], ['pigtails', 'Maria-chiquinha'],
            ['hat', 'Chapéu de palha', 'Com chapéu, gorro ou véu'], ['beanie', 'Gorro'], ['hijab', 'Véu'], ['turban', 'Turbante']
        ] }
    ] },
    { id: 'face', label: 'Rosto', view: 'face', fields: [
        { key: 'eyes', title: 'Olhos', options: [['default', 'Normal'], ['happy', 'Felizes'], ['hearts', 'Corações'], ['wink', 'Piscando'], ['surprised', 'Surpresos'], ['squint', 'Apertados'], ['closed', 'Fechados']] },
        { key: 'eyeColor', title: 'Cor dos olhos', as: 'color', options: [['#59402f', 'Castanho'], ['#2c1f1a', 'Preto'], ['#98733c', 'Mel'], ['#27715d', 'Verde'], ['#3979ad', 'Azul'], ['#6b7280', 'Cinza'], ['#7a4fc0', 'Violeta'], ['#b8324a', 'Vermelho']] },
        { key: 'lashes', title: 'Cílios', options: [['off', 'Discretos'], ['on', 'Marcados']] },
        { key: 'shadow', title: 'Sombra dos olhos', as: 'color', options: SHADOWS },
        { key: 'browStyle', title: 'Sobrancelhas', options: [['soft', 'Suaves'], ['natural', 'Naturais'], ['defined', 'Marcadas']] },
        { key: 'mouth', title: 'Boca', options: [['smile', 'Sorriso'], ['serious', 'Neutra'], ['open', 'Aberta'], ['tongue', 'Língua']] },
        { key: 'lips', title: 'Batom', as: 'color', options: LIPS },
        { key: 'blush', title: 'Bochechas', options: [['none', 'Sem cor'], ['soft', 'Leves'], ['strong', 'Rosadas']] },
        { key: 'freckles', title: 'Sardas', options: [['none', 'Sem sardas'], ['few', 'Poucas'], ['many', 'Muitas']] },
        { key: 'mark', title: 'Detalhe', options: [['none', 'Nenhum'], ['mole', 'Pinta'], ['scar', 'Cicatriz'], ['bandage', 'Curativo'], ['hearts', 'Corações'], ['stars', 'Estrelas'], ['paint', 'Listras'], ['whiskers', 'Gatinho']] }
    ] },
    { id: 'beard', label: 'Barba', view: 'face', only: look => !FEMALE(look), fields: [
        { key: 'facialHair', title: 'Barba e bigode', as: 'cards', options: [['none', 'Sem barba'], ['beardLight', 'Curta'], ['beard', 'Cheia'], ['beardLong', 'Comprida'], ['goatee', 'Cavanhaque'], ['moustache', 'Bigode'], ['handlebar', 'Bigode curvado']] },
        { key: 'facialHairColor', title: 'Cor da barba', as: 'color', options: [['', 'Igual ao cabelo'], ...HAIR_COLORS], only: look => look.facialHair !== 'none' }
    ] },
    { id: 'clothes', label: 'Roupa', view: 'body', fields: [
        { key: 'top', title: 'Roupa', as: 'cards', options: [['tshirt', 'Camiseta'], ['hoodie', 'Moletom'], ['sweater', 'Suéter'], ['overall', 'Jardineira'], ['blazer', 'Blazer'], ['dress', 'Vestido']] },
        { key: 'topColor', title: 'Cor de cima', as: 'color', options: CLOTHES_COLORS },
        { key: 'pantsColor', title: 'Cor de baixo', as: 'color', options: [['', 'Da roupa'], ...CLOTHES_COLORS], only: look => !(FEMALE(look) && look.top === 'dress') },
        { key: 'shoesColor', title: 'Cor do calçado', as: 'color', options: [['', 'Da roupa'], ...CLOTHES_COLORS] }
    ] },
    { id: 'glasses', label: 'Óculos', view: 'face', fields: [
        { key: 'glasses', title: 'Óculos', as: 'cards', options: [['none', 'Sem óculos'], ['glasses', 'Redondo'], ['wire', 'Aro fino'], ['square', 'Quadrado'], ['cat', 'Gatinho'], ['sunglasses', 'Escuro'], ['aviator', 'Aviador'], ['heart', 'Coração'], ['star', 'Estrela'], ['eyepatch', 'Tapa-olho']] },
        { key: 'glassesColor', title: 'Cor da armação', as: 'color', options: CLOTHES_COLORS, only: look => !['none', 'eyepatch'].includes(look.glasses) }
    ] },
    { id: 'body', label: 'Corpo', view: 'body', fields: [
        { key: 'body', title: 'Corpo', options: [['m', 'Homem'], ['f', 'Mulher']] },
        { key: 'skin', title: 'Tom de pele', as: 'color', options: [['#fbe6d4', 'Muito claro'], ['#f7d8c0', 'Claro'], ['#edb98a', 'Pêssego'], ['#dca273', 'Bege'], ['#c9875b', 'Dourado'], ['#b4713f', 'Bronze'], ['#9b5e3c', 'Moreno'], ['#7d4a31', 'Marrom'], ['#663b2c', 'Escuro'], ['#4a2a20', 'Muito escuro']] }
    ] }
];
const FIELDS = Object.fromEntries(LOOK_SECTIONS.flatMap(s => s.fields.map(f => [f.key, f])));

// As opções de um campo para este personagem (o vestido só existe no feminino).
export const lookOptions = (field, look) => (field.key === 'top' ? field.options.filter(([id]) => ELO_OUTFITS[look.body === 'f' ? 'f' : 'm'].includes(id)) : field.options);

// O valor que aparece marcado. Cabelo, barba e roupa podem guardar "a cor da roupa/do cabelo" como vazio.
export const lookValue = (look, key) => {
    if (key === 'pantsColor') return look.pantsCustom ? look.pantsColor : '';
    if (key === 'lashes' && !look.lashes) return look.body === 'f' ? 'on' : 'off';
    if (key === 'facialHairColor' && look.facialHairColor === look.hairColor) return '';
    if (key === 'top' && !ELO_OUTFITS[look.body === 'f' ? 'f' : 'm'].includes(look.top)) return 'tshirt';
    return look[key] ?? '';
};

const HEX = /^#[0-9a-f]{6}$/;
export const isColor = value => HEX.test(value);
const allows = (field, value) => field.options.some(([id]) => id === value) || (field.as === 'color' && isColor(value));

// Muda um campo e devolve o visual novo (ou null, se o valor não existe).
export const changeLook = (look, key, value) => {
    const field = FIELDS[key];
    if (!field || !allows(field, value)) return null;
    if (key === 'pantsColor') return value ? { ...look, pantsColor: value, pantsCustom: true } : { ...look, pantsCustom: false };
    // Barba da cor do cabelo continua acompanhando o cabelo.
    if (key === 'hairColor' && lookValue(look, 'facialHairColor') === '') return { ...look, hairColor: value, facialHairColor: '' };
    return { ...look, [key]: value };
};

// O que veio do save (meu ou da fazenda visitada): só passa valor conhecido; o resto volta ao padrão.
export const cleanLook = raw => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const base = defaultRecantoLook(), out = { ...base, lashes: '', lips: '', shadow: '', mark: 'none', shoesColor: '', pantsCustom: raw.pantsCustom === true };
    for (const field of Object.values(FIELDS)) {
        let value = raw[field.key];
        if (typeof value !== 'string') continue;
        if (field.as === 'color' && value) value = `#${value.trim().replace(/^#/, '').toLowerCase()}`;
        if (allows(field, value)) out[field.key] = value;
    }
    if (!out.pantsColor) out.pantsColor = base.pantsColor;
    if (raw.wear && typeof raw.wear === 'object') out.wear = raw.wear;
    return out;
};

// Sorteia cabelo, rosto, barba, roupa e óculos; corpo e tom de pele continuam os da pessoa.
export const shuffleLook = (look, random = Math.random) => {
    const pick = list => list[Math.floor(random() * list.length)], odds = p => random() < p;
    const of = key => pick(lookOptions(FIELDS[key], look).filter(([id]) => id && id !== 'none'))[0];
    const natural = HAIR_COLORS.slice(0, 8), hairs = FIELDS.hair.options.map(([id]) => id).filter(id => !['hijab', 'turban', ...(look.body === 'f' ? ['bald', 'buzz', 'balding'] : ['pigtails', 'braids'])].includes(id));
    return {
        ...look,
        hair: pick(hairs), hairColor: (odds(0.7) ? pick(natural) : pick(HAIR_COLORS))[0],
        eyes: odds(0.75) ? 'default' : of('eyes'), eyeColor: of('eyeColor'), mouth: odds(0.6) ? 'smile' : of('mouth'), browStyle: of('browStyle'),
        freckles: odds(0.25) ? of('freckles') : 'none', blush: pick(['none', 'soft', 'soft', 'strong']), mark: odds(0.2) ? of('mark') : 'none',
        lashes: look.body === 'f' ? 'on' : 'off', lips: look.body === 'f' && odds(0.4) ? of('lips') : '', shadow: look.body === 'f' && odds(0.25) ? of('shadow') : '',
        facialHair: look.body !== 'f' && odds(0.4) ? of('facialHair') : 'none', facialHairColor: '',
        top: of('top'), topColor: of('topColor'), pantsColor: of('pantsColor'), pantsCustom: odds(0.6), shoesColor: odds(0.5) ? of('shoesColor') : '',
        glasses: odds(0.3) ? of('glasses') : 'none', glassesColor: of('glassesColor')
    };
};

// Conferência do catálogo com os modelos que existem (tests/recanto-visual.test.mjs).
export const LOOK_MODELS = { hair: ELO_HEADS, facialHair: ELO_BEARDS, glasses: ELO_GLASSES };
