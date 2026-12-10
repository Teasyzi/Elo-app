// Avatar (DiceBear/SVG): editor, prévia, cores, aleatório e foto de perfil.
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

import { defaultCharacter } from '../elo/membership.js';

// --- SISTEMA LEGADO (SVG MANUAL) MANTIDO PARA RETROCOMPATIBILIDADE ---
const renderCharacterSVG = (config) => {
    const c = config || {};
    const skin = c.skin || 'fcd34d';
    const face = c.face || 'round';
    const hair = c.hair || 'spiky';
    const hairColor = c.hairColor || '0f172a';
    const eyes = c.eyes || 'normal';
    const mouth = c.mouth || 'smile';
    const shirt = c.shirt || 'tshirt';
    const shirtColor = c.shirtColor || '3b82f6';
    const pants = c.pants || 'jeans';
    const pantsColor = c.pantsColor || '1e293b';
    const accessory = c.accessory || 'none';

    const faceShape = {
        round: 'M50 8 C34 8 25 18 25 32 C25 47 35 54 50 54 C65 54 75 47 75 32 C75 18 66 8 50 8 Z',
        oval: 'M50 7 C35 7 28 18 28 33 C28 47 37 55 50 55 C63 55 72 47 72 33 C72 18 65 7 50 7 Z',
        soft: 'M50 9 C36 9 27 18 27 32 C27 46 37 53 50 54 C63 53 73 46 73 32 C73 18 64 9 50 9 Z'
    }[face];

    const head = `<path d="${faceShape}" fill="#${skin}"/>`;
    const neck = `<rect x="44" y="49" width="12" height="14" rx="5" fill="#${skin}"/>`;
    const torso = `<rect x="28" y="58" width="44" height="42" rx="11" fill="#${skin}"/>`;
    const arms = `<rect x="15" y="61" width="14" height="43" rx="7" fill="#${skin}"/><rect x="71" y="61" width="14" height="43" rx="7" fill="#${skin}"/>`;
    const legs = `<rect x="33" y="93" width="15" height="43" rx="7" fill="#${skin}"/><rect x="52" y="93" width="15" height="43" rx="7" fill="#${skin}"/>`;

    let shirtSVG = '';
    if (shirt === 'tshirt') shirtSVG = `<path d="M29 58 L17 63 L13 78 L27 81 L30 74 L30 98 L70 98 L70 74 L73 81 L87 78 L83 63 L71 58 Z" fill="#${shirtColor}"/>`;
    else if (shirt === 'tank') shirtSVG = `<path d="M33 57 L39 54 L43 64 L50 67 L57 64 L61 54 L67 57 L72 98 L28 98 Z" fill="#${shirtColor}"/>`;
    else if (shirt === 'longsleeve') shirtSVG = `<path d="M29 58 L17 62 L13 103 L29 103 L31 77 L31 98 L69 98 L69 77 L71 103 L87 103 L83 62 L71 58 Z" fill="#${shirtColor}"/>`;
    else if (shirt === 'hoodie') shirtSVG = `<path d="M28 58 Q50 48 72 58 L81 65 L85 102 L15 102 L19 65 Z" fill="#${shirtColor}"/><path d="M39 56 Q50 69 61 56" fill="none" stroke="#${skin}" stroke-width="5"/><path d="M45 72 L55 72 L53 93 L47 93 Z" fill="#1e293b" opacity=".25"/>`;
    else if (shirt === 'jacket') shirtSVG = `<path d="M27 58 L17 64 L14 101 L32 101 L33 73 L50 65 L67 73 L68 101 L86 101 L83 64 L73 58 Z" fill="#${shirtColor}"/><path d="M50 65 L50 99" stroke="#e2e8f0" stroke-width="2" opacity=".7"/>`;
    else if (shirt === 'dress') shirtSVG = `<path d="M35 56 Q50 62 65 56 L82 115 L18 115 Z" fill="#${shirtColor}"/><path d="M37 57 Q50 67 63 57" fill="none" stroke="#ffffff" stroke-width="2" opacity=".35"/>`;

    let pantsSVG = '';
    if (pants === 'shorts') pantsSVG = `<path d="M30 91 H70 V113 H52 V103 H48 V113 H30 Z" fill="#${pantsColor}"/>`;
    else if (pants === 'jeans') pantsSVG = `<path d="M30 91 H70 V102 L67 139 H52 V107 H48 V139 H33 L30 102 Z" fill="#${pantsColor}"/>`;
    else if (pants === 'skirt') pantsSVG = `<path d="M30 91 H70 L81 116 H19 Z" fill="#${pantsColor}"/>`;
    else if (pants === 'jogger') pantsSVG = `<path d="M30 91 H70 L67 138 H53 V105 H47 V138 H33 Z" fill="#${pantsColor}"/><path d="M33 108 H47 M53 108 H67" stroke="#ffffff" stroke-width="2" opacity=".18"/>`;

    let eyeSVG = '';
    if (eyes === 'happy') eyeSVG = `<path d="M37 29 Q42 24 47 29" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/><path d="M53 29 Q58 24 63 29" fill="none" stroke="#1e293b" stroke-width="3" stroke-linecap="round"/>`;
    else if (eyes === 'big') eyeSVG = `<circle cx="41" cy="30" r="4.5" fill="#fff"/><circle cx="59" cy="30" r="4.5" fill="#fff"/><circle cx="41" cy="30" r="2.4" fill="#1e293b"/><circle cx="59" cy="30" r="2.4" fill="#1e293b"/>`;
    else eyeSVG = `<circle cx="41" cy="30" r="3.2" fill="#1e293b"/><circle cx="59" cy="30" r="3.2" fill="#1e293b"/>`;

    let mouthSVG = '';
    if (mouth === 'small') mouthSVG = `<path d="M46 39 Q50 41 54 39" fill="none" stroke="#1e293b" stroke-width="2" stroke-linecap="round"/>`;
    else if (mouth === 'open') mouthSVG = `<path d="M44 38 Q50 48 56 38 Q54 47 50 47 Q46 47 44 38 Z" fill="#7f1d1d"/>`;
    else mouthSVG = `<path d="M44 37 Q50 45 56 37" fill="none" stroke="#1e293b" stroke-width="2.3" stroke-linecap="round"/>`;

    const cheeks = `<circle cx="34" cy="38" r="3.5" fill="#ef4444" opacity=".18"/><circle cx="66" cy="38" r="3.5" fill="#ef4444" opacity=".18"/>`;

    let backHair = '';
    if (hair === 'long') backHair = `<path d="M20 29 Q50 -2 80 29 L84 77 Q50 88 16 77 Z" fill="#${hairColor}"/>`;
    else if (hair === 'ponytail') backHair = `<path d="M66 20 Q92 22 83 62 Q76 69 68 58 Z" fill="#${hairColor}"/>`;
    else if (hair === 'braids') backHair = `<path d="M27 22 Q17 39 20 80 L29 80 L31 45 Z M73 22 Q83 39 80 80 L71 80 L69 45 Z" fill="#${hairColor}"/>`;

    let frontHair = '';
    if (hair === 'spiky') frontHair = `<path d="M22 25 Q28 1 41 12 L50 0 L58 12 Q72 2 78 25 Q66 16 50 18 Q34 16 22 25 Z" fill="#${hairColor}"/>`;
    else if (hair === 'short') frontHair = `<path d="M25 24 Q26 3 50 8 Q74 3 75 24 Q68 17 62 17 Q50 13 38 17 Q32 17 25 24 Z" fill="#${hairColor}"/>`;
    else if (hair === 'long') frontHair = `<path d="M22 25 Q26 0 50 7 Q74 0 78 25 L72 52 L65 52 L65 27 Q50 18 35 27 L35 52 L28 52 Z" fill="#${hairColor}"/>`;
    else if (hair === 'bangs') frontHair = `<path d="M23 23 Q28 2 50 7 Q72 2 77 23 Q68 19 61 28 L55 18 L49 30 L42 18 L35 28 Q30 22 23 23 Z" fill="#${hairColor}"/>`;
    else if (hair === 'curly') frontHair = `<g fill="#${hairColor}"><circle cx="30" cy="20" r="12"/><circle cx="42" cy="12" r="13"/><circle cx="55" cy="10" r="14"/><circle cx="68" cy="18" r="12"/><circle cx="25" cy="28" r="9"/><circle cx="75" cy="28" r="9"/></g>`;
    else if (hair === 'afro') frontHair = `<circle cx="50" cy="18" r="28" fill="#${hairColor}"/><circle cx="27" cy="25" r="10" fill="#${hairColor}"/><circle cx="73" cy="25" r="10" fill="#${hairColor}"/>`;
    else if (hair === 'braids') frontHair = `<path d="M24 25 Q29 6 50 9 Q71 6 76 25 Q70 16 62 17 Q50 12 38 17 Q30 16 24 25 Z" fill="#${hairColor}"/>`;
    else if (hair === 'mohawk') frontHair = `<path d="M35 21 L42 2 L49 17 L56 0 L64 21 Z" fill="#${hairColor}"/>`;

    let accessorySVG = '';
    if (accessory === 'glasses') accessorySVG = `<rect x="34" y="25" width="14" height="10" rx="3" fill="none" stroke="#1e293b" stroke-width="2"/><rect x="52" y="25" width="14" height="10" rx="3" fill="none" stroke="#1e293b" stroke-width="2"/><line x1="48" y1="30" x2="52" y2="30" stroke="#1e293b" stroke-width="2"/>`;
    else if (accessory === 'sunglasses') accessorySVG = `<rect x="34" y="25" width="14" height="10" rx="3" fill="#111827"/><rect x="52" y="25" width="14" height="10" rx="3" fill="#111827"/><line x1="48" y1="30" x2="52" y2="30" stroke="#111827" stroke-width="2"/>`;
    else if (accessory === 'beard') accessorySVG = `<path d="M33 40 Q50 56 67 40 Q64 50 50 52 Q36 50 33 40 Z" fill="#${hairColor}"/>`;
    else if (accessory === 'mustache') accessorySVG = `<path d="M43 39 Q48 35 50 40 Q52 35 57 39 Q55 44 50 42 Q45 44 43 39 Z" fill="#${hairColor}"/>`;
    else if (accessory === 'earrings') accessorySVG = `<circle cx="24" cy="39" r="3" fill="#fbbf24"/><circle cx="76" cy="39" r="3" fill="#fbbf24"/>`;
    else if (accessory === 'cap') accessorySVG = `<path d="M21 22 Q50 3 79 22 L79 28 L21 28 Z" fill="#7c3aed"/><path d="M70 27 Q84 26 88 31" fill="none" stroke="#7c3aed" stroke-width="5" stroke-linecap="round"/>`;
    else if (accessory === 'crown') accessorySVG = `<path d="M31 13 L38 24 L50 11 L62 24 L69 13 L66 29 L34 29 Z" fill="#fbbf24"/><path d="M35 28 H65" stroke="#f59e0b" stroke-width="3"/>`;
    else if (accessory === 'necklace') accessorySVG = `<path d="M36 54 Q50 70 64 54" fill="none" stroke="#fbbf24" stroke-width="2"/><circle cx="50" cy="66" r="3" fill="#fbbf24"/>`;

    const shoes = `<path d="M31 136 H48 Q51 142 45 146 H30 Q27 142 31 136 Z" fill="#111827"/><path d="M52 136 H69 Q73 142 68 146 H53 Q49 142 52 136 Z" fill="#111827"/>`;

    return `<svg viewBox="0 0 100 150" xmlns="http://www.w3.org/2000/svg" class="w-full h-full drop-shadow-md">${backHair}${arms}${legs}${neck}${torso}${pantsSVG}${shirtSVG}${shoes}${head}${eyeSVG}${cheeks}${mouthSVG}${frontHair}${accessorySVG}</svg>`;
};

// --- SISTEMA DE AVATARES DICEBEAR ---
// DiceBear 10.x usa nomes como topVariant, clothesVariant,
// eyesVariant, mouthVariant, hairVariant etc.
// A seed permanece a mesma quando o usuário altera manualmente
// uma característica; ela só muda no botão "Aleatório".

window.renderAvatar = (charConfig, seedStr) => {
    if (charConfig && charConfig.provider === 'dicebear') {
        const style = charConfig.style || 'avataaars';
        const seed = charConfig.seed || seedStr || currentUser?.uid || 'elo-seed';
        const params = new URLSearchParams();

        params.set('seed', seed);

        Object.entries(charConfig.options || {}).forEach(([key, value]) => {
            if (value === undefined || value === null || value === '') return;
            if ((key === 'accessoriesVariant' || key === 'facialHairVariant') && value === 'none') return;

            // DiceBear 10.x aceita valores de lista separados por vírgula.
            const finalValue = Array.isArray(value) ? value.join(',') : value;
            if (finalValue !== '') params.set(key, finalValue);
        });

        // Evita cache do navegador durante a edição do avatar.
        return `<img src="https://api.dicebear.com/10.x/${encodeURIComponent(style)}/svg?${params.toString()}" class="w-full h-full drop-shadow-md object-cover" alt="Avatar"/>`;
    }

    return renderCharacterSVG(charConfig);
};

const avatarStyleNames = {
    'avataaars':'Avataaars — clássico', 'adventurer':'Adventurer — expressivo',
    'adventurer-neutral':'Adventurer Neutral — suave', 'big-ears':'Big Ears — divertido',
    'big-smile':'Big Smile — sorridente', 'bottts':'Bottts — robô', 'croodles':'Croodles — desenhado',
    'fun-emoji':'Fun Emoji — emoji', 'lorelei':'Lorelei — ilustrado', 'micah':'Micah — moderno',
    'notionists':'Notionists — casual', 'open-peeps':'Open Peeps — desenhado', 'personas':'Personas — moderno',
    'pixel-art':'Pixel Art — pixelado', 'toon-head':'Toon Head — cartoon'
};

// Editor simplificado: somente as opções que realmente fazem sentido
// para um criador de personagem no app.
const avatarLabelMap = {
    topVariant:'Cabelo',
    eyesVariant:'Olhos',
    eyebrowsVariant:'Sobrancelhas',
    mouthVariant:'Boca',
    facialHairVariant:'Barba e bigode',
    clothesVariant:'Roupa',
    clothesGraphicVariant:'Estampa da roupa',
    accessoriesVariant:'Acessórios',
    skinColor:'Tom de pele',
    hairColor:'Cor do cabelo',
    facialHairColor:'Cor da barba / bigode',
    clothesColor:'Cor da roupa',
    accessoriesColor:'Cor dos acessórios'
};

const avatarValueMap = {
    none:'Nenhum',
    bigHair:'Cabelo grande', bob:'Chanel', bun:'Coque', curly:'Cacheado', curvy:'Volumoso',
    dreads:'Dreads', dreads01:'Dreads', dreads02:'Dreads', frida:'Tranças', frizzle:'Cacheado volumoso',
    fro:'Black power', froBand:'Black power com faixa', hat:'Chapéu', hijab:'Hijab', longButNotTooLong:'Longo',
    miaWallace:'Mia Wallace', shaggy:'Desfiado', shaggyMullet:'Mullet', shavedSides:'Laterais raspadas',
    shortCurly:'Curto cacheado', shortFlat:'Curto liso', shortRound:'Curto arredondado', shortWaved:'Curto ondulado',
    sides:'Repartido de lado', straight01:'Liso 1', straight02:'Liso 2', straightAndStrand:'Liso com mecha',
    theCaesar:'César', theCaesarAndSidePart:'César com repartido', turban:'Turbante', winterHat02:'Gorro 1',
    winterHat03:'Gorro 2', winterHat04:'Gorro 3', winterHat1:'Gorro',
    closed:'Fechados', cry:'Chorando', default:'Normal', eyeRoll:'Revirando', happy:'Felizes', hearts:'Corações',
    side:'Olhando de lado', squint:'Semicerrados', surprised:'Surpresos', wink:'Piscando', winkWacky:'Piscando divertido', xDizzy:'X',
    angry:'Bravos', angryNatural:'Bravos naturais', defaultNatural:'Naturais', flatNatural:'Retas', frownNatural:'Franzidas',
    raisedExcited:'Levantadas', raisedExcitedNatural:'Levantadas naturais', sadConcerned:'Preocupadas', sadConcernedNatural:'Preocupadas naturais',
    unibrowNatural:'Unidas', upDown:'Assimétricas', upDownNatural:'Assimétricas naturais',
    concerned:'Preocupada', disbelief:'Desconfiada', eating:'Comendo', grimace:'Careta', sad:'Triste', screamOpen:'Aberta',
    serious:'Séria', smile:'Sorrindo', tongue:'Língua para fora', twinkle:'Sorriso brilhante', vomit:'Engraçada',
    beardLight:'Barba leve', beardMajestic:'Barba cheia', beardMedium:'Barba média', moustacheFancy:'Bigode fino', moustacheMagnum:'Bigode cheio',
    blazerAndShirt:'Blazer e camisa', blazerAndSweater:'Blazer e suéter', collarAndSweater:'Suéter', graphicShirt:'Camiseta estampada',
    hoodie:'Moletom', overall:'Macacão', shirtCrewNeck:'Camiseta gola redonda', shirtScoopNeck:'Camiseta gola aberta', shirtVNeck:'Camiseta gola V',
    bat:'Morcego', bear:'Urso', cumbia:'Cumbia', deer:'Cervo', diamond:'Diamante', hola:'Olá', pizza:'Pizza', resist:'Resist', skull:'Caveira', skullOutline:'Caveira contorno',
    eyepatch:'Tapa-olho', kurt:'Kurt', prescription01:'Óculos 1', prescription02:'Óculos 2', round:'Óculos redondos', sunglasses:'Óculos escuros', wayfarers:'Wayfarer'
};

const avatarOptionLabel = key => avatarLabelMap[key] || key;
const avatarValueLabel = value => avatarValueMap[value] || String(value).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]/g,' ');
const avatarOptionId = key => `db-${key.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

const avatarColorPresets = [
    '#111827','#374151','#6b7280','#f8fafc','#ef4444','#f97316','#f59e0b','#eab308',
    '#22c55e','#14b8a6','#06b6d4','#3b82f6','#6366f1','#8b5cf6','#a855f7','#ec4899',
    '#be123c','#7c2d12','#78350f','#92400e','#d08b5b','#edb98a','#ffdbb4','#f8cfae'
];
const AVATAR_DEFAULT_COLORS = {
    skinColor: '#edb98a', hairColor: '#38221d', facialHairColor: '#38221d',
    clothesColor: '#6366f1', accessoriesColor: '#1f2937'
};

// Apenas estes controles aparecem no criador.
const AVATAARS_SIMPLE_OPTIONS = new Set([
    // Componentes visuais
    'topVariant','eyesVariant','eyebrowsVariant','mouthVariant','facialHairVariant',
    'clothesVariant','clothesGraphicVariant','accessoriesVariant',

    // Cores
    'skinColor','hairColor','facialHairColor','clothesColor','accessoriesColor',

    // Probabilidades internas usadas para garantir que uma escolha
    // manual de barba/acessório/estampa realmente apareça.
    'facialHairProbability','accessoriesProbability','clothesGraphicProbability'
]);

window.avatarEditorTab = 'appearance';
window.setAvatarEditorTab = tab => {
    const availableTabs = new Set(['appearance', 'face', 'clothes']);
    window.avatarEditorTab = availableTabs.has(tab) ? tab : 'appearance';
    document.querySelectorAll('.avatar-editor-tab').forEach(btn => {
        const active = btn.dataset.avatarTab === window.avatarEditorTab;
        btn.className = `avatar-editor-tab rounded-lg px-2 py-2 text-[9px] font-black flex items-center justify-center gap-1 transition-all ${active ? 'bg-pink-600 text-white shadow-md' : 'text-slate-500 hover:text-slate-200'}`;
    });
    document.querySelectorAll('[data-avatar-section]').forEach(section => {
        section.classList.toggle('hidden', section.dataset.avatarSection !== window.avatarEditorTab);
    });
};

// Mapeamento que conecta a parte do corpo/roupa à sua respectiva cor
const avatarColorMap = {
    'topVariant': 'hairColor',
    'facialHairVariant': 'facialHairColor',
    'clothesVariant': 'clothesColor',
    'accessoriesVariant': 'accessoriesColor'
};

// O editor só usa este subconjunto fixo do Avataaars. Mantemos as opções no app para o
// perfil abrir sem depender da API da DiceBear, que às vezes não responde no celular.
const enumField = values => ({ type: 'enum', values });
const AVATAARS_LOCAL_SCHEMA = {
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
let avataaarsSchemaMemory = null;
const getAvataaarsSchema = async () => (avataaarsSchemaMemory ||= AVATAARS_LOCAL_SCHEMA);

let avatarFieldsRequest = 0;
window.updateAvatarFields = async (savedOptions = null) => {
    const styleEl = document.getElementById('db-style');
    const container = document.getElementById('dynamic-avatar-fields');
    if (!styleEl || !container) return;
    const request = ++avatarFieldsRequest;

    const style = 'avataaars';
    styleEl.value = style;

    container.innerHTML = `
                <div class="rounded-2xl bg-slate-900 border border-slate-800 p-5 text-center">
                    <i class="ph-bold ph-spinner animate-spin text-pink-500 text-xl"></i>
                    <p class="text-[10px] font-bold text-slate-500 mt-2">Preparando seu personagem...</p>
                </div>`;

    try {
        const schema = await getAvataaarsSchema();
        if (request !== avatarFieldsRequest || !container.isConnected) return;

        // As probabilidades são usadas internamente e não precisam
        // aparecer como controles para o usuário.
        const entries = Object.entries(schema || {})
            .filter(([key]) => AVATAARS_SIMPLE_OPTIONS.has(key));

        const colorKeys = new Set([
            'skinColor',
            'hairColor',
            'facialHairColor',
            'clothesColor',
            'accessoriesColor'
        ]);

        const entryByKey = new Map(entries);

        const normalizeColor = (value, fallback) => {
            if (typeof value !== 'string' || !value) {
                return fallback;
            }

            return value.startsWith('#')
                ? value
                : `#${value}`;
        };

        const getSavedValue = key => {
            const saved = savedOptions?.[key];
            return Array.isArray(saved) ? saved[0] : saved;
        };

        const renderColorPicker = colorKey => {
            const meta = schema[colorKey];
            if (!meta) return '';

            const id = avatarOptionId(colorKey);
            const savedValue = getSavedValue(colorKey);

            return `
                        <div class="flex items-center gap-1.5 shrink-0" title="Escolher cor">
                            <input
                                id="${id}"
                                data-avatar-option="${colorKey}"
                                type="color"
                                value="${normalizeColor(savedValue, AVATAR_DEFAULT_COLORS[colorKey] || '#6366f1')}"
                                data-change="updateCharacterPreview()"
                                class="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 cursor-pointer p-0.5 shadow-inner"
                            />
                        </div>`;
        };

        const renderField = ([key, meta]) => {
            const id = avatarOptionId(key);
            const label = avatarOptionLabel(key);
            const savedValue = getSavedValue(key);

            // Campos de cor ficam ao lado do componente correspondente.
            if (colorKeys.has(key)) {
                return '';
            }

            if (
                meta?.type === 'enum' &&
                Array.isArray(meta.values)
            ) {
                const associatedColorKey = avatarColorMap[key];
                const colorPickerHTML = associatedColorKey
                    ? renderColorPicker(associatedColorKey)
                    : '';

                return `
                            <div class="bg-slate-900 border border-slate-800 rounded-2xl p-3">
                                <span class="text-[9px] uppercase tracking-widest font-black text-slate-400 block mb-1.5">
                                    ${label}
                                </span>

                                <div class="flex items-center gap-2">
                                    <select
                                        id="${id}"
                                        data-avatar-option="${key}"
                                        data-change="${key === 'facialHairVariant' ? "handleFacialHairChange()" : key === 'accessoriesVariant' ? "handleAccessoriesChange()" : 'updateCharacterPreview()'}"
                                        class="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-white text-[11px] font-bold outline-none focus:border-pink-500 shadow-inner"
                                    >
                                        ${key === 'facialHairVariant' ? `<option value="none" ${(!savedValue || savedValue === 'none') ? 'selected' : ''}>Nenhum</option>` : ''}
                                        ${key === 'accessoriesVariant' ? `<option value="none" ${(!savedValue || savedValue === 'none') ? 'selected' : ''}>Sem óculos / acessório</option>` : ''}
                                        ${key === 'clothesGraphicVariant' ? `<option value="none" ${(!savedValue || savedValue === 'none') ? 'selected' : ''}>Sem estampa</option>` : ''}
                                        ${meta.values.map(v => `
                                            <option
                                                value="${String(v).replace(/"/g, '&quot;')}"
                                                ${String(savedValue ?? '') === String(v) ? 'selected' : ''}
                                            >
                                                ${avatarValueLabel(v)}
                                            </option>
                                        `).join('')}
                                    </select>

                                    ${colorPickerHTML}
                                </div>
                            </div>`;
            }

            return '';
        };

        // Tom de pele não possui um componente associado,
        // então ele recebe seu próprio controle de cor.
        const skinColorHTML = renderColorPicker('skinColor');

        const sections = [
            { id: 'face', title: 'Rosto', icon: 'ph-smiley', note: 'Escolha olhos, sobrancelhas, boca e tom de pele.', keys: ['eyesVariant', 'eyebrowsVariant', 'mouthVariant'], extra: `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-3"><span class="text-[9px] uppercase tracking-widest font-black text-slate-400 block mb-1.5">Tom de pele</span><div class="flex items-center gap-2">${skinColorHTML}</div></div>` },
            { id: 'appearance', title: 'Aparência', icon: 'ph-user', note: 'Mude o cabelo, a barba e os acessórios.', keys: ['topVariant', 'facialHairVariant', 'accessoriesVariant'] },
            { id: 'clothes', title: 'Roupas', icon: 'ph-t-shirt', note: 'Escolha a roupa, a estampa e as cores.', keys: ['clothesVariant', 'clothesGraphicVariant'] }
        ];
        container.innerHTML = sections.map(section => `
                    <section data-avatar-section="${section.id}" class="${window.avatarEditorTab === section.id ? '' : 'hidden'} space-y-3">
                        <div class="flex items-center gap-2 mb-1">
                            <div class="w-7 h-7 rounded-lg bg-pink-500/10 text-pink-400 flex items-center justify-center"><i class="ph-fill ${section.icon}"></i></div>
                            <div><h5 class="text-xs font-black text-white">${section.title}</h5><p class="text-[9px] text-slate-500">${section.note}</p></div>
                        </div>
                        <div class="avatar-option-list character-options-list space-y-2.5 overflow-y-auto pr-1 custom-scrollbar">
                            ${section.keys.map(key => entryByKey.get(key)).filter(Boolean).map(renderField).join('')}
                            ${section.extra || ''}
                        </div>
                    </section>`).join('');
        window.setAvatarEditorTab(window.avatarEditorTab);

        // Restaura as probabilidades internas, sem mostrar controles extras.
        const facialHairProbability = document.createElement('input');
        facialHairProbability.type = 'hidden';
        facialHairProbability.id = 'db-facialHairProbability';
        facialHairProbability.dataset.avatarOption = 'facialHairProbability';
        facialHairProbability.value =
            getSavedValue('facialHairProbability') ?? (getSavedValue('facialHairVariant') === 'none' ? '0' : '100');
        container.appendChild(facialHairProbability);

        const accessoriesProbability = document.createElement('input');
        accessoriesProbability.type = 'hidden';
        accessoriesProbability.id = 'db-accessoriesProbability';
        accessoriesProbability.dataset.avatarOption = 'accessoriesProbability';
        accessoriesProbability.value =
            getSavedValue('accessoriesProbability') ??
            ((!getSavedValue('accessoriesVariant') || getSavedValue('accessoriesVariant') === 'none') ? '0' : '100');
        container.appendChild(accessoriesProbability);

        const clothesGraphicProbability = document.createElement('input');
        clothesGraphicProbability.type = 'hidden';
        clothesGraphicProbability.id = 'db-clothesGraphicProbability';
        clothesGraphicProbability.dataset.avatarOption = 'clothesGraphicProbability';
        clothesGraphicProbability.value =
            getSavedValue('clothesGraphicProbability') ?? (!getSavedValue('clothesGraphicVariant') || getSavedValue('clothesGraphicVariant') === 'none' ? '0' : '100');
        container.appendChild(clothesGraphicProbability);

        updateCharacterPreview();

    } catch (error) {
        if (request !== avatarFieldsRequest || !container.isConnected) return;
        console.error('Erro ao carregar opções do Avataaars:', error);

        container.innerHTML = `
                    <div class="rounded-2xl bg-red-500/10 border border-red-500/20 p-4 text-center">
                        <i class="ph-fill ph-warning text-red-400 text-xl"></i>
                        <p class="text-[10px] font-bold text-red-300 mt-2">
                            Não foi possível carregar o criador.
                        </p>
                    </div>`;
    }
};

window.setAvatarColor=(id,color)=>{const input=document.getElementById(id), label=document.getElementById(`${id}-text-label`); if(input)input.value=color; if(label)label.textContent=color; updateCharacterPreview();};

window.getCharacterConfigFromUI = () => {
    const styleEl = document.getElementById('db-style');

    if (!styleEl) {
        return defaultCharacter();
    }

    const options = {};

    document
        .querySelectorAll('#dynamic-avatar-fields [data-avatar-option]')
        .forEach(field => {
            const key = field.dataset.avatarOption;

            let value;

            if (field.type === 'checkbox') {
                value = field.checked;
            } else {
                value = field.value;
            }

            if (
                value === '' ||
                value === undefined ||
                value === null
            ) {
                return;
            }

            // DiceBear aceita cores hexadecimais sem o '#'
            // nos parâmetros da HTTP API.
            if (
                field.type === 'color' &&
                typeof value === 'string'
            ) {
                value = value.replace(/^#/, '');
            }

            if (key === 'accessoriesVariant' && value === 'none') {
                options.accessoriesProbability = '0';
                return;
            }

            options[key] = value;
        });

    const accessoriesSelect = document.getElementById('db-accessoriesVariant');
    if (accessoriesSelect?.value === 'none') {
        delete options.accessoriesVariant;
        options.accessoriesProbability = '0';
    }

    const facialHairSelect = document.getElementById('db-facialHairVariant');
    if (facialHairSelect?.value === 'none') {
        delete options.facialHairVariant;
        options.facialHairProbability = '0';
    }

    if (!window.currentAvatarSeed) {
        window.currentAvatarSeed =
            currentUser?.uid || 'elo-preview';
    }

    return {
        provider: 'dicebear',
        style: styleEl.value || 'avataaars',
        seed: window.currentAvatarSeed,
        options
    };
};

window.handleFacialHairChange = () => {
    const select = document.getElementById('db-facialHairVariant');
    const probability = document.getElementById('db-facialHairProbability');
    if (select && probability) probability.value = select.value === 'none' ? '0' : '100';
    updateCharacterPreview();
};

window.handleAccessoriesChange = () => {
    const select = document.getElementById('db-accessoriesVariant');
    const probability = document.getElementById('db-accessoriesProbability');
    if (select && probability) probability.value = select.value === 'none' ? '0' : '100';
    updateCharacterPreview();
};

// V36.11.7: a prévia do avatar redesenha no máximo uma vez por quadro (vários inputs disparam juntos).
let characterPreviewRaf = 0;
let characterPreviewRequest = 0;
let characterPreviewTimer = 0;
window.updateCharacterPreview = () => {
    if (characterPreviewRaf) return;
    characterPreviewRaf = requestAnimationFrame(() => {
        characterPreviewRaf = 0;
        renderCharacterPreviewNow();
    });
};
const renderCharacterPreviewNow = () => {
    const request = ++characterPreviewRequest;
    const container =
        document.getElementById('character-preview');

    if (!container) return;

    const config = getCharacterConfigFromUI();

    if (config.provider !== 'dicebear') {
        container.innerHTML =
            renderAvatar(config, currentUser?.uid);
        return;
    }

    const options = config.options || {};
    const top = String(options.topVariant || 'shortRound');
    const legacyHair = /^(fro|froBand)$/.test(top) ? 'afro'
        : /curly|frizzle/i.test(top) ? 'curly'
            : /dread|frida/i.test(top) ? 'braids'
                : /^bob$/.test(top) ? 'bangs'
                    : /long|straight|bigHair|miaWallace|shaggy|curvy|hijab|turban/i.test(top) ? 'long' : 'short';
    const legacyAccessory = /^winterHat|^hat$/.test(top) ? 'cap'
        : options.accessoriesVariant === 'sunglasses' ? 'sunglasses'
            : options.accessoriesVariant === 'eyepatch' ? 'sunglasses'
                : options.accessoriesVariant && options.accessoriesVariant !== 'none' ? 'glasses' : 'none';
    const beard = options.facialHairVariant;
    const localConfig = {
        skin: String(options.skinColor || AVATAR_DEFAULT_COLORS.skinColor).replace(/^#/, ''),
        hair: legacyHair,
        hairColor: String(options.hairColor || AVATAR_DEFAULT_COLORS.hairColor).replace(/^#/, ''),
        eyes: options.eyesVariant === 'happy' || options.eyesVariant === 'wink' ? 'happy'
            : ['surprised','hearts'].includes(options.eyesVariant) ? 'big' : 'normal',
        mouth: ['screamOpen','eating','vomit','tongue'].includes(options.mouthVariant) ? 'open'
            : ['serious','concerned','sad','grimace'].includes(options.mouthVariant) ? 'small' : 'smile',
        shirt: 'tshirt',
        shirtColor: String(options.clothesColor || AVATAR_DEFAULT_COLORS.clothesColor).replace(/^#/, ''),
        pants: 'jeans', pantsColor: '334155',
        accessory: beard && beard !== 'none' ? (beard.startsWith('moustache') ? 'mustache' : 'beard') : legacyAccessory
    };
    // Mostra uma prévia instantânea feita no app; a versão DiceBear entra quando a rede responder.
    container.innerHTML = renderCharacterSVG(localConfig);
    const hero = document.getElementById('profile-hero-avatar');
    if (hero) hero.innerHTML = container.innerHTML;
    if (characterPreviewTimer) clearTimeout(characterPreviewTimer);

    const params = new URLSearchParams();

    params.set(
        'seed',
        config.seed || currentUser?.uid || 'elo-preview'
    );

    Object.entries(config.options || {}).forEach(([key, value]) => {
        if (
            value === undefined ||
            value === null ||
            value === ''
        ) {
            return;
        }

        if (Array.isArray(value)) {
            params.set(key, value.join(','));
            return;
        }

        if (typeof value === 'boolean') {
            params.set(key, value ? 'true' : 'false');
            return;
        }

        // A API HTTP do DiceBear usa hexadecimal sem '#'
        // para as opções de cor.
        if (
            typeof value === 'string' &&
            key.toLowerCase().includes('color')
        ) {
            params.set(key, value.replace(/^#/, ''));
            return;
        }

        params.set(key, String(value));
    });

    /*
     * Se o usuário escolheu uma barba, acessório ou estampa,
     * precisamos garantir que o componente esteja habilitado.
     *
     * No Avataaars:
     * - barba: default 10%
     * - acessórios: default 10%
     * - estampa: default 100%
     */
    const facialHair = config.options.facialHairVariant;

    if (!facialHair || facialHair === 'none') {
        params.delete('facialHairVariant');
        params.set('facialHairProbability', '0');
    } else {
        params.set('facialHairProbability', '100');
    }

    const accessories =
        config.options.accessoriesVariant;

    if (!accessories || accessories === 'none') {
        params.delete('accessoriesVariant');
        params.set('accessoriesProbability', '0');
    } else {
        params.set('accessoriesProbability', '100');
    }

    const graphic = options.clothesGraphicVariant;

    if (graphic && graphic !== 'none') {
        params.set('clothesGraphicProbability', '100');
    } else {
        params.delete('clothesGraphicVariant');
        params.set('clothesGraphicProbability', '0');
    }

    // Evita cache do navegador durante a edição.
    // Mantém o cache do navegador para evitar uma nova requisição a cada toque.
    // O preview é atualizado pela própria URL das opções selecionadas.

    const img = document.createElement('img');

    img.className =
        'w-full h-full drop-shadow-md object-contain';

    img.alt = 'Seu personagem';
    img.decoding = 'async';

    img.onload = () => {
        if (request !== characterPreviewRequest || !container.isConnected) return;
        container.replaceChildren(img);
        const hero = document.getElementById('profile-hero-avatar');
        if (hero) hero.innerHTML = container.innerHTML;
    };

    img.onerror = () => {
        if (request !== characterPreviewRequest) return;
        console.error(
            'Erro ao carregar avatar DiceBear:',
            img.src
        );
    };

    characterPreviewTimer = setTimeout(() => {
        if (request === characterPreviewRequest && container.isConnected) {
            img.src = `https://api.dicebear.com/10.x/avataaars/svg?${params.toString()}`;
        }
    }, 160);
};

window.randomizeCharacter = () => {
    // O seed só muda quando o usuário pede um novo personagem aleatório.
    window.currentAvatarSeed =
        'random-' +
        Date.now() +
        '-' +
        Math.random()
            .toString(36)
            .substring(2, 10);

    document
        .querySelectorAll(
            '#dynamic-avatar-fields [data-avatar-option]'
        )
        .forEach(field => {

            if (field.type === 'checkbox') {
                field.checked = Math.random() > 0.5;
                return;
            }

            if (field.type === 'color') {
                field.value =
                    avatarColorPresets[
                        Math.floor(
                            Math.random() *
                            avatarColorPresets.length
                        )
                    ];
                return;
            }

            if (
                field.tagName === 'SELECT' &&
                field.options.length
            ) {
                field.value =
                    field.options[
                        Math.floor(
                            Math.random() *
                            field.options.length
                        )
                    ].value;
            }
        });

    // O aleatório pode escolher "nenhum". Nesse caso a probabilidade também
    // precisa ficar em zero para o DiceBear não inserir óculos/barba sozinho.
    const facialHairProbability = document.getElementById('db-facialHairProbability');
    const facialHairVariant = document.getElementById('db-facialHairVariant');
    if (facialHairProbability) {
        facialHairProbability.value = facialHairVariant?.value === 'none' ? '0' : '100';
    }

    const accessoriesProbability = document.getElementById('db-accessoriesProbability');
    const accessoriesVariant = document.getElementById('db-accessoriesVariant');
    if (accessoriesProbability) {
        accessoriesProbability.value = accessoriesVariant?.value === 'none' ? '0' : '100';
    }

    const clothesGraphicProbability =
        document.getElementById(
            'db-clothesGraphicProbability'
        );

    if (clothesGraphicProbability) {
        const graphic = document.getElementById('db-clothesGraphicVariant')?.value;
        clothesGraphicProbability.value = graphic && graphic !== 'none' ? '100' : '0';
    }

    updateCharacterPreview();
};

window.resetCharacter = () => {
    const styleEl = document.getElementById('db-style');

    if (styleEl) {
        styleEl.value = 'avataaars';
    }

    window.currentAvatarSeed =
        currentUser?.uid || 'elo-seed';

    window.avatarEditorTab = 'appearance';

    updateAvatarFields();
};

window.handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            let width = img.width, height = img.height;
            if (width > height) { if (width > 150) { height *= 150/width; width = 150; } } 
            else { if (height > 150) { width *= 150/height; height = 150; } }
            canvas.width = width; canvas.height = height;
            canvas.getContext('2d').drawImage(img, 0, 0, width, height);
            const b64 = canvas.toDataURL('image/jpeg', 0.6);
            const imgEl = document.getElementById('profile-photo-img');
            imgEl.src = b64; imgEl.dataset.base64 = b64;
            imgEl.classList.remove('hidden');
            document.getElementById('profile-photo-placeholder').classList.add('hidden');
        };
        img.src = event.target.result;
    };
    reader.readAsDataURL(file);
};
