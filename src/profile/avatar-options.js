// Partes, opções e cores do criador de personagem. Sem DOM, para os testes rodarem no Node.
// O estilo é o Avataaars (Pablo Stanley, uso livre); quem desenha é src/profile/avatar-draw.js.

const HAIR_COLORS = ['#1c1917', '#38221d', '#4a312c', '#724133', '#a55728', '#b58143', '#d6b370', '#c93305', '#9ca3af', '#e8e1e1', '#ec4899', '#8b5cf6'];
const CLOTHES_COLORS = ['#111827', '#6b7280', '#f8fafc', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#7c2d12'];

export const AVATAR_COLORS = {
    skinColor: ['#ffdbb4', '#f8cfae', '#edb98a', '#d08b5b', '#c07a4a', '#ae5d29', '#8d5524', '#614335', '#4a2f22'],
    hairColor: HAIR_COLORS,
    hatColor: CLOTHES_COLORS,
    facialHairColor: HAIR_COLORS.slice(0, 10),
    clothesColor: CLOTHES_COLORS,
    accessoriesColor: ['#1f2937', '#78350f', '#be123c', '#3b82f6', '#8b5cf6', '#ec4899', '#f8fafc']
};

// Chapéus, gorros e lenços usam a cor própria; o resto usa a cor do cabelo.
const HATS = new Set(['hat', 'hijab', 'turban', 'winterHat1', 'winterHat02', 'winterHat03', 'winterHat04']);

const WHOLE = '14 14 252 252', FACE = '30 20 220 220';

// `items`: valor da DiceBear → nome na tela. O valor vazio é "sem esta peça".
// `crop`: pedaço do personagem que aparece na miniatura. `color`: qual cor a peça escolhida usa.
export const AVATAR_PARTS = [
    { id: 'topVariant', title: 'Cabelo', crop: WHOLE, color: look => !look.topVariant ? null : HATS.has(look.topVariant) ? 'hatColor' : 'hairColor', items: {
        shortRound: 'Curto arredondado', shortWaved: 'Curto ondulado', shortFlat: 'Curto liso', shortCurly: 'Curto cacheado',
        theCaesar: 'César', theCaesarAndSidePart: 'César repartido', sides: 'Só nas laterais', shavedSides: 'Laterais raspadas',
        '': 'Careca', shaggyMullet: 'Mullet', shaggy: 'Desfiado', frizzle: 'Cacheado alto', bob: 'Chanel', bun: 'Coque',
        curly: 'Cacheado', curvy: 'Volumoso', bigHair: 'Cabelão', longButNotTooLong: 'Longo', miaWallace: 'Franja reta',
        straight01: 'Liso', straight02: 'Liso de lado', straightAndStrand: 'Liso com mecha', dreads: 'Dreads longos',
        dreads01: 'Dreads curtos', dreads02: 'Dreads médios', frida: 'Trança com flores', fro: 'Black power', froBand: 'Black power com faixa',
        hat: 'Chapéu', hijab: 'Hijab', turban: 'Turbante', winterHat1: 'Gorro com orelhas', winterHat02: 'Gorro peruano',
        winterHat03: 'Gorro de Natal', winterHat04: 'Gorro com chifrinhos'
    } },
    { id: 'skinColor', title: 'Pele', crop: FACE, items: Object.fromEntries(AVATAR_COLORS.skinColor.map((color, i) => [color, `Tom de pele ${i + 1}`])) },
    { id: 'eyesVariant', title: 'Olhos', crop: '92 72 96 96', items: {
        default: 'Normais', happy: 'Felizes', wink: 'Piscando', winkWacky: 'Piscada divertida', hearts: 'Corações', closed: 'Fechados',
        surprised: 'Surpresos', squint: 'Apertados', side: 'De lado', eyeRoll: 'Revirando', cry: 'Chorando', xDizzy: 'Tontos'
    } },
    { id: 'eyebrowsVariant', title: 'Sobrancelhas', crop: '92 58 96 96', items: {
        defaultNatural: 'Naturais', default: 'Finas', raisedExcited: 'Levantadas', raisedExcitedNatural: 'Levantadas naturais',
        flatNatural: 'Retas', upDown: 'Uma levantada', upDownNatural: 'Uma levantada natural', angry: 'Bravas', angryNatural: 'Bravas naturais',
        frownNatural: 'Franzidas', sadConcerned: 'Preocupadas', sadConcernedNatural: 'Preocupadas naturais', unibrowNatural: 'Unidas'
    } },
    { id: 'mouthVariant', title: 'Boca', crop: '92 108 96 96', items: {
        smile: 'Sorriso', default: 'Sorriso leve', twinkle: 'Sorrisinho', tongue: 'Língua para fora', serious: 'Séria', concerned: 'Preocupada',
        disbelief: 'Desconfiada', sad: 'Triste', grimace: 'Careta', screamOpen: 'Gritando', eating: 'Comendo', vomit: 'Enjoada'
    } },
    { id: 'facialHairVariant', title: 'Barba', crop: FACE, color: look => look.facialHairVariant ? 'facialHairColor' : null, items: {
        '': 'Sem barba', beardLight: 'Barba rala', beardMedium: 'Barba média', beardMajestic: 'Barba cheia',
        moustacheFancy: 'Bigode enrolado', moustacheMagnum: 'Bigode cheio'
    } },
    { id: 'accessoriesVariant', title: 'Óculos', crop: FACE, color: look => look.accessoriesVariant ? 'accessoriesColor' : null, items: {
        '': 'Sem óculos', round: 'Redondos', prescription01: 'De grau', prescription02: 'De grau grossos', wayfarers: 'Clássicos',
        sunglasses: 'Escuros', kurt: 'Kurt', eyepatch: 'Tapa-olho'
    } },
    { id: 'clothesVariant', title: 'Roupa', crop: '24 104 232 176', color: () => 'clothesColor', items: {
        shirtCrewNeck: 'Camiseta', shirtScoopNeck: 'Camiseta canoa', shirtVNeck: 'Camiseta gola V', hoodie: 'Moletom', overall: 'Macacão',
        collarAndSweater: 'Suéter com gola', blazerAndShirt: 'Blazer', blazerAndSweater: 'Blazer com suéter'
    }, prints: {
        pizza: 'Pizza', bear: 'Urso', bat: 'Morcego', deer: 'Cervo', diamond: 'Diamante', hola: 'Hola', cumbia: 'Cumbia',
        resist: 'Resist', skull: 'Caveira', skullOutline: 'Caveira vazada'
    } }
];

export const DEFAULT_LOOK = {
    topVariant: 'shortWaved', hairColor: '#38221d', hatColor: '#ef4444', skinColor: '#edb98a', eyesVariant: 'happy',
    eyebrowsVariant: 'defaultNatural', mouthVariant: 'smile', facialHairVariant: '', facialHairColor: '#38221d',
    accessoriesVariant: '', accessoriesColor: '#1f2937', clothesVariant: 'hoodie', clothesGraphicVariant: 'pizza', clothesColor: '#6366f1'
};

// Tudo que dá para escolher numa parte: { nome, mudança no personagem }. As estampas
// trocam também a roupa, porque só a camiseta estampada mostra o desenho.
export const partChoices = part => [
    ...Object.entries(part.items).map(([value, name]) => ({ name, set: { [part.id]: value } })),
    ...Object.entries(part.prints || {}).map(([print, name]) => ({ name: `Camiseta ${name}`, print: true, set: { clothesVariant: 'graphicShirt', clothesGraphicVariant: print } }))
];
export const isChosen = (look, set) => Object.entries(set).every(([key, value]) => look[key] === value);

const pick = (list, random) => list[Math.floor(random() * list.length)];
export const randomLook = (random = Math.random) => {
    const look = { ...DEFAULT_LOOK };
    for (const key of Object.keys(AVATAR_COLORS)) look[key] = pick(AVATAR_COLORS[key], random);
    look.facialHairColor = AVATAR_COLORS.facialHairColor.includes(look.hairColor) ? look.hairColor : '#38221d';
    for (const part of AVATAR_PARTS) Object.assign(look, pick(partChoices(part), random).set);
    // Barba e óculos em todo sorteio cansam: a maioria sai sem.
    if (random() < .7) look.facialHairVariant = '';
    if (random() < .6) look.accessoriesVariant = '';
    return look;
};

// Peças que podem faltar: a DiceBear liga e desliga pela probabilidade.
const OPTIONAL = ['topVariant', 'facialHairVariant', 'accessoriesVariant'];
const probabilityOf = key => key.replace('Variant', 'Probability');

// Personagem escolhido → o que vai para a conta. O formato é o mesmo das versões antigas do
// app (cor sem "#", probabilidade em texto), então quem não atualizou vê o personagem igual.
// Tudo é gravado explícito: a seed não decide mais nada e deixou de levar o id da conta.
export const lookToCharacter = look => {
    const options = {};
    for (const [key, value] of Object.entries(look)) {
        if (key.endsWith('Color')) options[key] = String(value).replace(/^#/, '');
        else if (!OPTIONAL.includes(key)) { if (key !== 'clothesGraphicVariant' || look.clothesVariant === 'graphicShirt') options[key] = value; }
        else if (value) { options[key] = value; options[probabilityOf(key)] = '100'; }
        else options[probabilityOf(key)] = '0';
    }
    return { provider: 'dicebear', style: 'avataaars', seed: 'elo', options };
};

const isEmpty = value => value === undefined || value === null || value === '';
// O que está salvo na conta → opções da biblioteca. Descarta o que ela não entende, porque
// uma opção inválida faz o desenho inteiro falhar.
export const drawOptions = options => {
    const out = {};
    for (const [key, raw] of Object.entries(options || {})) {
        const list = (Array.isArray(raw) ? raw : String(raw ?? '').split(',')).filter(value => !isEmpty(value)).map(value => String(value).trim());
        if (!list.length) continue;
        if (/^[a-z]+Variant$/i.test(key)) {
            const known = list.filter(value => /^\w+$/.test(value) && !(value === 'none' && OPTIONAL.includes(key)));
            if (known.length) out[key] = known;
        } else if (/^[a-z]+Color$/i.test(key)) {
            const colors = list.map(value => `#${value.replace(/^#/, '').toLowerCase()}`).filter(value => /^#[0-9a-f]{6}$/.test(value));
            if (colors.length) out[key] = colors;
        } else if (/^[a-z]+Probability$/i.test(key) && Number.isFinite(Number(list[0]))) {
            out[key] = Math.min(100, Math.max(0, Number(list[0])));
        }
    }
    return out;
};

// Opções resolvidas pela biblioteca → personagem do criador, com o padrão no que ela não usou.
export const resolvedToLook = resolved => {
    const look = { ...DEFAULT_LOOK };
    for (const key of Object.keys(DEFAULT_LOOK)) {
        const value = Array.isArray(resolved?.[key]) ? resolved[key][0] : resolved?.[key];
        if (OPTIONAL.includes(key)) look[key] = value || '';
        else if (value) look[key] = value;
    }
    // "Sem estampa" do criador antigo: a camiseta estampada saía lisa, e continua lisa.
    if (look.clothesVariant === 'graphicShirt' && !resolved.clothesGraphicVariant) look.clothesGraphicVariant = 'none';
    return look;
};

// Cor do palco: acompanha a roupa, mas nem tão escura que esconda um cabelo preto, nem
// tão clara que apague o texto branco dos botões.
export const stageColor = hex => {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(String(hex).slice(at, at + 2), 16) / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), light = (max + min) / 2, spread = max - min;
    const hue = !spread ? 0 : max === r ? ((g - b) / spread + 6) % 6 : max === g ? (b - r) / spread + 2 : (r - g) / spread + 4;
    const saturation = !spread ? 0 : spread / (1 - Math.abs(2 * light - 1));
    return `hsl(${Math.round(hue * 60)} ${Math.round(Math.min(saturation, .45) * 100)}% ${Math.round(Math.min(.46, Math.max(.36, light * .74)) * 100)}%)`;
};
