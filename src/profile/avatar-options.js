// Partes, opções e cores do criador de personagem. Sem DOM, para os testes rodarem no Node.
// O estilo é o Avataaars (Pablo Stanley, uso livre) com as peças do Elo (avatar-pieces.js); quem desenha é
// avatar-draw.js.

const HAIR_COLORS = ['#1c1917', '#38221d', '#4a312c', '#724133', '#a55728', '#b58143', '#d6b370', '#c93305', '#9ca3af', '#e8e1e1', '#ec4899', '#8b5cf6'];
// Duas cores: a primeira na raiz, a segunda nas pontas.
const HAIR_DUOS = ['#1c1917,#ec4899', '#1c1917,#3b82f6', '#38221d,#d6b370', '#724133,#f97316', '#d6b370,#ec4899', '#8b5cf6,#22d3ee'];
const CLOTHES_COLORS = ['#111827', '#6b7280', '#f8fafc', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#7c2d12'];

export const AVATAR_COLORS = {
    skinColor: ['#ffdbb4', '#f8cfae', '#edb98a', '#d08b5b', '#c07a4a', '#ae5d29', '#8d5524', '#614335', '#4a2f22'],
    hairColor: [...HAIR_COLORS, ...HAIR_DUOS],
    hatColor: CLOTHES_COLORS,
    facialHairColor: HAIR_COLORS.slice(0, 10),
    clothesColor: CLOTHES_COLORS,
    accessoriesColor: ['#1f2937', '#78350f', '#be123c', '#3b82f6', '#8b5cf6', '#ec4899', '#f8fafc'],
    extraColor: CLOTHES_COLORS
};

// Peças do Elo → a peça do Avataaars que entra no lugar nas versões antigas do app, que não as conhecem.
// O valor vazio é "sem esta peça". As estampas viram camiseta lisa.
export const ELO_PIECES = {
    topVariant: { ponytail: 'bun', pigtails: 'bun', spaceBuns: 'bun', braids: 'longButNotTooLong', mohawk: 'shortWaved', fade: 'theCaesarAndSidePart', cap: 'hat', capBack: 'hat' },
    facialHairVariant: { stubble: 'beardLight', goatee: 'beardLight', chin: 'beardLight', pencil: 'moustacheFancy', sideburns: '' },
    accessoriesVariant: { hearts: 'sunglasses', catEye: 'prescription02', aviator: 'sunglasses', square: 'prescription01' },
    clothesGraphicVariant: { heart: '', halfLeft: '', halfRight: '', cat: '', moon: '', infinity: '' },
    earringVariant: { hoop: '', stud: '', drop: '', heart: '' },
    detailVariant: { freckles: '', blush: '', frecklesBlush: '', mole: '', cheekHeart: '', bandage: '' },
    extraVariant: { catEars: '', bow: '', crown: '', flower: '', headphones: '' }
};
// Onde cada peça do Elo é guardada na conta, ao lado das opções da DiceBear.
const ELO_KEYS = {
    topVariant: 'eloTop', facialHairVariant: 'eloFacialHair', accessoriesVariant: 'eloAccessories', clothesGraphicVariant: 'eloGraphic',
    earringVariant: 'eloEarring', detailVariant: 'eloDetail', extraVariant: 'eloExtra'
};
const ELO_ONLY = ['earringVariant', 'detailVariant', 'extraVariant', 'extraColor'];

// Chapéus, gorros e lenços usam a cor própria; o resto usa a cor do cabelo.
const HATS = new Set(['cap', 'capBack', 'hat', 'hijab', 'turban', 'winterHat1', 'winterHat02', 'winterHat03', 'winterHat04']);

const WHOLE = '14 14 252 252', FACE = '30 20 220 220';

// `items`: valor da DiceBear → nome na tela. O valor vazio é "sem esta peça".
// `crop`: pedaço do personagem que aparece na miniatura. `color`: qual cor a peça escolhida usa.
export const AVATAR_PARTS = [
    { id: 'topVariant', title: 'Cabelo', crop: WHOLE, color: look => !look.topVariant ? null : HATS.has(look.topVariant) ? 'hatColor' : 'hairColor', items: {
        shortRound: 'Curto arredondado', shortWaved: 'Curto ondulado', shortFlat: 'Curto liso', shortCurly: 'Curto cacheado',
        theCaesar: 'César', theCaesarAndSidePart: 'César repartido', fade: 'Topete degradê', mohawk: 'Moicano', sides: 'Só nas laterais', shavedSides: 'Laterais raspadas',
        '': 'Careca', shaggyMullet: 'Mullet', shaggy: 'Desfiado', frizzle: 'Cacheado alto', bob: 'Chanel', bun: 'Coque',
        spaceBuns: 'Dois coques', ponytail: 'Rabo de cavalo', pigtails: 'Maria-chiquinha', braids: 'Duas tranças',
        curly: 'Cacheado', curvy: 'Volumoso', bigHair: 'Cabelão', longButNotTooLong: 'Longo', miaWallace: 'Franja reta',
        straight01: 'Liso', straight02: 'Liso de lado', straightAndStrand: 'Liso com mecha', dreads: 'Dreads longos',
        dreads01: 'Dreads curtos', dreads02: 'Dreads médios', frida: 'Trança com flores', fro: 'Black power', froBand: 'Black power com faixa',
        cap: 'Boné', capBack: 'Boné para trás', hat: 'Chapéu', hijab: 'Hijab', turban: 'Turbante', winterHat1: 'Gorro com orelhas', winterHat02: 'Gorro peruano',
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
        '': 'Sem barba', stubble: 'Por fazer', beardLight: 'Barba rala', beardMedium: 'Barba média', beardMajestic: 'Barba cheia',
        goatee: 'Cavanhaque', chin: 'Barbicha', sideburns: 'Costeletas', pencil: 'Bigode fino', moustacheFancy: 'Bigode enrolado',
        moustacheMagnum: 'Bigode cheio'
    } },
    { id: 'accessoriesVariant', title: 'Óculos', crop: FACE, color: look => look.accessoriesVariant ? 'accessoriesColor' : null, items: {
        '': 'Sem óculos', round: 'Redondos', prescription01: 'De grau', prescription02: 'De grau grossos', square: 'Quadrados finos',
        catEye: 'Gatinho', hearts: 'Coração', wayfarers: 'Clássicos', sunglasses: 'Escuros', aviator: 'Aviador', kurt: 'Kurt', eyepatch: 'Tapa-olho'
    } },
    { id: 'earringVariant', title: 'Brincos', crop: '48 88 84 84', items: {
        '': 'Sem brinco', hoop: 'Argola', stud: 'Pérola', drop: 'Gota', heart: 'Coração'
    } },
    { id: 'detailVariant', title: 'Detalhes', crop: '75 72 130 130', items: {
        '': 'Sem detalhe', freckles: 'Sardas', blush: 'Bochecha corada', frecklesBlush: 'Sardas e bochecha corada', mole: 'Pinta',
        cheekHeart: 'Coração na bochecha', bandage: 'Curativo'
    } },
    { id: 'extraVariant', title: 'Enfeites', crop: '14 0 252 252', color: look => look.extraVariant && look.extraVariant !== 'crown' ? 'extraColor' : null, items: {
        '': 'Sem enfeite', bow: 'Laço', flower: 'Flor', catEars: 'Orelhas de gato', crown: 'Coroa', headphones: 'Fone de ouvido'
    } },
    { id: 'clothesVariant', title: 'Roupa', crop: '24 104 232 176', color: () => 'clothesColor', items: {
        shirtCrewNeck: 'Camiseta', shirtScoopNeck: 'Camiseta canoa', shirtVNeck: 'Camiseta gola V', hoodie: 'Moletom', overall: 'Macacão',
        collarAndSweater: 'Suéter com gola', blazerAndShirt: 'Blazer', blazerAndSweater: 'Blazer com suéter'
    }, prints: {
        heart: 'Coração', halfLeft: 'Meio coração (esquerda)', halfRight: 'Meio coração (direita)', cat: 'Gato', moon: 'Lua e estrela', infinity: 'Infinito',
        pizza: 'Pizza', bear: 'Urso', bat: 'Morcego', deer: 'Cervo', diamond: 'Diamante', hola: 'Hola', cumbia: 'Cumbia',
        resist: 'Resist', skull: 'Caveira', skullOutline: 'Caveira vazada'
    } }
];

export const DEFAULT_LOOK = {
    topVariant: 'shortWaved', hairColor: '#38221d', hatColor: '#ef4444', skinColor: '#edb98a', eyesVariant: 'happy',
    eyebrowsVariant: 'defaultNatural', mouthVariant: 'smile', facialHairVariant: '', facialHairColor: '#38221d',
    accessoriesVariant: '', accessoriesColor: '#1f2937', earringVariant: '', detailVariant: '', extraVariant: '', extraColor: '#ec4899',
    clothesVariant: 'hoodie', clothesGraphicVariant: 'pizza', clothesColor: '#6366f1'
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
    // Uma cor só é o comum; as duas cores aparecem de vez em quando.
    look.hairColor = pick(random() < .12 ? HAIR_DUOS : HAIR_COLORS, random);
    look.facialHairColor = AVATAR_COLORS.facialHairColor.includes(look.hairColor) ? look.hairColor : '#38221d';
    for (const part of AVATAR_PARTS) Object.assign(look, pick(partChoices(part), random).set);
    // Barba, óculos e enfeites em todo sorteio cansam: a maioria sai sem.
    for (const [key, without] of [['facialHairVariant', .7], ['accessoriesVariant', .6], ['earringVariant', .7], ['detailVariant', .65], ['extraVariant', .8]]) {
        if (random() < without) look[key] = '';
    }
    return look;
};

// Peças que podem faltar: a DiceBear liga e desliga pela probabilidade.
const OPTIONAL = ['topVariant', 'facialHairVariant', 'accessoriesVariant'];
const probabilityOf = key => key.replace('Variant', 'Probability');
const PLAIN_SHIRT = 'shirtCrewNeck';

// Personagem escolhido → o que vai para a conta. O formato é o mesmo das versões antigas do
// app (cor sem "#", probabilidade em texto), então quem não atualizou vê o personagem igual,
// ou o mais parecido: a peça do Elo vai à parte, e no campo de sempre fica a substituta.
// Tudo é gravado explícito: a seed não decide mais nada e deixou de levar o id da conta.
export const lookToCharacter = look => {
    const base = { ...look }, elo = {};
    for (const [key, saved] of Object.entries(ELO_KEYS)) {
        const standIn = ELO_PIECES[key][look[key]];
        if (typeof standIn !== 'string' || (key === 'clothesGraphicVariant' && look.clothesVariant !== 'graphicShirt')) continue;
        elo[saved] = look[key];
        base[key] = standIn;
        if (key === 'clothesGraphicVariant') base.clothesVariant = PLAIN_SHIRT;
        if (key === 'extraVariant') elo.eloExtraColor = look.extraColor.replace(/^#/, '');
    }
    // Duas cores vão à parte. A chave não pode terminar em "Color": a versão antiga manda tudo para a API, que
    // confere toda chave assim e recusaria o desenho inteiro por causa da vírgula.
    if (look.hairColor.includes(',')) { elo.eloHair = look.hairColor.replace(/#/g, ''); base.hairColor = look.hairColor.split(',')[0]; }
    const options = {};
    for (const [key, value] of Object.entries(base)) {
        if (ELO_ONLY.includes(key)) continue;
        if (key.endsWith('Color')) options[key] = value.replace(/^#/, '');
        else if (!OPTIONAL.includes(key)) { if (key !== 'clothesGraphicVariant' || base.clothesVariant === 'graphicShirt') options[key] = value; }
        else if (value) { options[key] = value; options[probabilityOf(key)] = '100'; }
        else options[probabilityOf(key)] = '0';
    }
    return { provider: 'dicebear', style: 'avataaars', seed: 'elo', options: { ...options, ...elo } };
};

// As peças do Elo que estão na conta, no formato do criador. Cada uma só vale se a substituta ainda
// está no lugar: se uma versão antiga do app trocou o cabelo, vale a troca.
export const eloPieces = options => {
    const pieces = {};
    for (const [key, saved] of Object.entries(ELO_KEYS)) {
        const id = options?.[saved], standIn = ELO_PIECES[key][id];
        if (typeof id !== 'string' || typeof standIn !== 'string') continue;
        const now = key === 'clothesGraphicVariant' ? (options.clothesVariant === PLAIN_SHIRT ? '' : null)
            : String(options[probabilityOf(key)]) === '0' ? '' : options[key] ?? '';
        if (now !== standIn) continue;
        pieces[key] = id;
        if (key === 'clothesGraphicVariant') pieces.clothesVariant = 'graphicShirt';
        if (key === 'extraVariant') pieces.extraColor = toColors([options.eloExtraColor])[0] || DEFAULT_LOOK.extraColor;
    }
    const duo = typeof options?.eloHair === 'string' ? toColors(options.eloHair.split(',')) : [];
    if (duo.length === 2 && duo[0] === toColors([options.hairColor])[0]) pieces.hairColor = duo.join();
    return pieces;
};

const toColors = list => list.map(value => `#${String(value).trim().replace(/^#/, '').toLowerCase()}`).filter(value => /^#[0-9a-f]{6}$/.test(value));
const isEmpty = value => value === undefined || value === null || value === '';
// O que está salvo na conta → opções da biblioteca. Descarta o que ela não entende, porque
// uma opção inválida faz o desenho inteiro falhar.
export const drawOptions = options => {
    const out = {};
    for (const [key, raw] of Object.entries(options || {})) {
        if (key.startsWith('elo')) continue;
        const list = (Array.isArray(raw) ? raw : String(raw ?? '').split(',')).filter(value => !isEmpty(value)).map(value => String(value).trim());
        if (!list.length) continue;
        if (/^[a-z]+Variant$/i.test(key)) {
            const known = list.filter(value => /^\w+$/.test(value) && !(value === 'none' && OPTIONAL.includes(key)));
            if (known.length) out[key] = known;
        } else if (/^[a-z]+Color$/i.test(key)) {
            const colors = toColors(list);
            if (colors.length) out[key] = colors;
        } else if (/^[a-z]+Probability$/i.test(key) && Number.isFinite(Number(list[0]))) {
            out[key] = Math.min(100, Math.max(0, Number(list[0])));
        }
    }
    return out;
};

// Opções resolvidas pela biblioteca → personagem do criador, com o padrão no que ela não usou.
// Ela só devolve a cor das peças que desenhou: a do cabelo debaixo do boné, por exemplo, vem do que foi salvo.
export const resolvedToLook = (resolved, options) => {
    const look = { ...DEFAULT_LOOK }, saved = drawOptions(options);
    for (const key of Object.keys(DEFAULT_LOOK)) {
        const found = resolved[key] ?? (key.endsWith('Color') ? saved[key] : null), value = Array.isArray(found) ? found[0] : found;
        if (OPTIONAL.includes(key)) look[key] = value || '';
        else if (value) look[key] = value;
    }
    // "Sem estampa" do criador antigo: a camiseta estampada saía lisa, e continua lisa.
    if (look.clothesVariant === 'graphicShirt' && !resolved.clothesGraphicVariant) look.clothesGraphicVariant = 'none';
    return look;
};

// Personagem do criador → opções do estilo com as peças do Elo (avatar-pieces.js), todas explícitas.
export const lookToDrawing = look => {
    const out = {};
    for (const [key, value] of Object.entries(look)) {
        if (key.endsWith('Color')) out[key] = value.split(',');
        else if (OPTIONAL.includes(key) || ELO_ONLY.includes(key)) { out[probabilityOf(key)] = value ? 100 : 0; if (value) out[key] = [value]; }
        else out[key] = [value];
    }
    if (out.hairColor.length > 1) Object.assign(out, { hairColorFill: 'linear', hairColorAngle: 90 });
    return out;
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
