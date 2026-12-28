// Peças desenhadas para o Elo no traço do Avataaars: cabelos, barbas, óculos, brincos, detalhes do rosto,
// enfeites e estampas que a DiceBear não tem. Só dados: quem desenha é avatar-draw.js, e o nome de cada
// peça e a substituta nas versões antigas do app ficam em avatar-options.js.
//
// Coordenadas do quadro inteiro (280×280): cabeça x 84–196, topo y 36, olhos y 112, boca y 155, queixo y 186,
// orelhas y 98–136. As cores com nome ('hair', 'clothes'…) seguem a escolha da pessoa; as com "#" são fixas.

const FIXED = /^(#|black$|white$|none$)/;
const paint = color => (FIXED.test(color) ? color : { type: 'color', name: color });
const el = (name, attributes, children) => ({ name, type: 'element', attributes, ...(children && { children }) });
const area = (d, fill, extra) => el('path', { d, fill: paint(fill), ...extra });
const line = (d, stroke, width, opacity) => el('path', {
    d, fill: 'none', stroke: paint(stroke), 'stroke-width': String(width), 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    ...(opacity && { 'stroke-opacity': String(opacity) })
});
const dot = (x, y, r, fill, extra) => area(`M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`, fill, extra);
const alpha = opacity => ({ 'fill-opacity': String(opacity) });
const shadow = (d, opacity) => area(d, 'black', alpha(opacity));
const HOLES = { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd' };
// O outro lado do rosto: a mesma peça espelhada.
const flip = children => el('g', { transform: 'translate(280 0) scale(-1 1)' }, children);
const both = children => [...children, flip(children)];
const heart = (x, y, s) => `M${x} ${y + 17 * s}C${x - 21 * s} ${y + 3 * s} ${x - 25 * s} ${y - 6 * s} ${x - 20 * s} ${y - 14 * s}`
    + `C${x - 15 * s} ${y - 21 * s} ${x - 4 * s} ${y - 19 * s} ${x} ${y - 9 * s}C${x + 4 * s} ${y - 19 * s} ${x + 15 * s} ${y - 21 * s} ${x + 20 * s} ${y - 14 * s}`
    + `C${x + 25 * s} ${y - 6 * s} ${x + 21 * s} ${y + 3 * s} ${x} ${y + 17 * s}Z`;

// Cabelo preso: contorno da cabeça com a linha da testa.
const TIED = 'M82 103C76 54 103 27 140 27s64 27 58 76c-1.3 3-3.4 3-3.8 0-1-17-7.6-31-20.2-38-20.6-9.6-47.4-9.6-68 0-12.6 7-19.2 21-20.2 38-.4 3-2.5 3-3.8 0Z';
// Raspado: segue o contorno da cabeça, senão a transparência mancha o fundo.
const SHAVED = 'M84 104V92a56 56 0 0 1 112 0v12c-2.5 0-4-1.5-4.5-4-1.5-16-6-27-17.5-34-20-9-48-9-68 0-11.5 7-16 18-17.5 34-.5 2.5-2 4-4.5 4Z';
const PARTING = line('M140 28c-1.5 10-1.5 20 0 30', 'black', 2, .18);
// O elástico tem a cor da roupa, a mesma do fundo do criador: sem o brilho, parecia um buraco no cabelo.
const SCRUNCHIE = 'M138 31c4-9 16-13 25-8 4 2.6 3 8-1 11-7 4.6-17 5-22 3-2.5-1-3-3.4-2-6Z';
const PIGTAIL = [
    area('M88 74C62 52 34 72 33 108c-.7 26 6 48 21 66 1.5-9 4-14 9-19 12-12 24-28 25-50Z', 'hair'),
    line('M62 84c-12 12-15 34-9 58', 'black', 2.5, .16)
];
// Cinco gomos que afinam, o elástico e a ponta.
const BRAID = [
    ...[0, 1, 2, 3, 4].flatMap(i => {
        const x = 72 - i * .8, y = 128 + i * 19, w = 13 - i * .7;
        return [
            area(`M${x} ${y - 5}c${w} -3 ${w + 3} 8 ${w - 1} 15c-3 6 -8 9 -${w - 1} 9.5c-5 -.5 -10 -3.5 -${w - 1} -9.5c-4 -7 -${w - 10} -18 ${w - 1} -15Z`, 'hair'),
            line(`M${x - w + 3} ${y + 2}c4 6 8 8 ${w - 3} 9.5c5 -1.5 8 -4 ${w - 3} -9.5`, 'black', 2, .18)
        ];
    }),
    area('M61 219h15l-1 7H62Z', 'clothes'),
    area('M62 226h13c3 8 1 16-6 22-8-6-10-14-7-22Z', 'hair')
];
const UNDER_CAP = area('M82 108c-1-14 1-24 5-32h106c4 8 6 18 5 32-1 3-3 3-3.6 0-.6-10-3-18-7.4-24H93c-4.4 6-6.8 14-7.4 24-.6 3-2.6 3-3.6 0Z', 'hair');
const CAP_BRIM = 'M83 77c17-9 37-13 57-13s40 4 57 13c6 4 8 10 5 15-2 3-6 3-9 1-14-9-32-13-53-13s-39 4-53 13c-3 2-7 2-9-1-3-5-1-11 5-15Z';
const CAP_BAND = 'M82 84c36-13 80-13 116 0v7c-36-12-80-12-116 0Z';
const CAP_BACK_BRIM = 'M186 76c16-2 28 3 36 12 2 4-1 7-5 6-10-3-20-4-31-2Z';

// `back` fica atrás da cabeça e dos ombros; `front`, no lugar do cabelo.
const HAIR = {
    ponytail: {
        back: [
            area('M146 33C160 2 210 0 224 42c9 29-5 54 1 82 2.4 11 5.6 19 10 27-20-2-35-18-37-46-1.5-22-6-48-46-58Z', 'hair'),
            line('M196 26c16 14 18 36 15 58-1.7 13-1 26 4 38', 'black', 2.5, .16)
        ],
        front: [area(TIED, 'hair'), area(SCRUNCHIE, 'clothes'), shadow(SCRUNCHIE, .12), line('M143 31c3-4 9-6.5 15-6M147 34c4-1 9-3 13-6', 'white', 2, .55)]
    },
    pigtails: {
        back: both(PIGTAIL),
        front: [area(TIED, 'hair'), PARTING, ...both([dot(84, 76, 6.5, 'clothes'), dot(84, 76, 6.5, 'black', alpha(.12)), line('M81 75c.5-2 2-3 4-3', 'white', 2, .55)])]
    },
    spaceBuns: { front: [
        dot(97, 31, 21, 'hair'), dot(183, 31, 21, 'hair'),
        line('M86 27c3-8 12-12 20-8M88 38c5 5 12 6 18 2M194 27c-3-8-12-12-20-8M192 38c-5 5-12 6-18 2', 'black', 2.2, .18),
        area(TIED, 'hair'), PARTING
    ] },
    braids: { front: [
        ...both(BRAID),
        area('M80 126C70 58 100 27 140 27s70 31 60 99c-3 6-9 6-10 0 2-34-6-52-16-60-20.6-9.6-47.4-9.6-68 0-10 8-18 26-16 60-1 6-7 6-10 0Z', 'hair'),
        PARTING
    ] },
    mohawk: { front: [
        area(SHAVED, 'hair', alpha(.34)),
        area('M117 66C106 46 105 26 113 9c5 5 9 6 12 5 1-6 3-10 6-14 4 6 8 9 13 10 2-4 5-7 9-9 1 7 4 11 9 13 3 0 5-1 7-3 5 19 3 38-6 55-14-5-32-5-46 0Z', 'hair'),
        line('M128 24c-2 11-2 22 0 32M141 20c-1 13-1 24 0 35M154 24c2 11 1 22-1 32', 'black', 2.2, .16)
    ] },
    fade: { front: [
        area(SHAVED, 'hair', alpha(.4)),
        area('M96 68C82 46 92 20 122 20c10-14 40-19 60-5 17 12 18 36 5 54-8-7-20-10-33-9-22 2-42-1-58 8Z', 'hair'),
        line('M112 36c10-9 26-9 40-6M122 48c14-6 30-4 44-1', 'black', 2.2, .16)
    ] },
    cap: { front: [
        UNDER_CAP,
        area('M83 78C80 42 106 22 140 22s60 20 57 56c-17-7-36-10-57-10s-40 3-57 10Z', 'hat'),
        line('M140 22v45M112 28c-8 11-11 24-11 41M168 28c8 11 11 24 11 41', 'black', 2, .14),
        dot(140, 22, 4.5, 'hat'), area(CAP_BRIM, 'hat'), shadow(CAP_BRIM, .22),
        area('M140 58c-11-7-14-12-12-17 2-4.6 9-4.6 12 .6 3-5.2 10-5.2 12-.6 2 5-1 10-12 17Z', 'white')
    ] },
    capBack: {
        back: [area(CAP_BACK_BRIM, 'hat'), shadow(CAP_BACK_BRIM, .22)],
        front: [
            UNDER_CAP, area('M118 80c0-26 44-26 44 0Z', 'hair'),
            area('M82 84C78 42 104 22 140 22s62 20 58 62c-11-5-23-8-35-9.5 0-28-46-28-46 0C105 76 93 79 82 84Z', 'hat'),
            line('M108 28c-7 12-10 26-9 45M172 28c7 12 10 26 9 45', 'black', 2, .14),
            area(CAP_BAND, 'hat'), shadow(CAP_BAND, .2), dot(140, 22, 4.5, 'hat')
        ]
    }
};

const BEARD = {
    stubble: [area('M84 108c3 14 9 24 19 26 6 1 12-1 17-2 13-3 27-3 40 0 5 1 11 3 17 2 10-2 16-12 19-26v16c0 5-.1 8-.3 11.9A56 56 0 0 1 164 180.6a56 56 0 0 1-48 0 56 56 0 0 1-31.7-44.7C84 132 84 129 84 124Z'
        + 'm56 36.5c-12 0-20 3-20 9.5 0 8 8 14 20 14s20-6 20-14c0-6.5-8-9.5-20-9.5Z', 'facialHair', { ...HOLES, ...alpha(.32) })],
    goatee: [area('M140 137c-19 0-30 10-30 26 0 21 13 33 30 33s30-12 30-33c0-16-11-26-30-26Z'
        + 'm0 8.5c13 0 21 4 21 10.5 0 10-8 18-21 18s-21-8-21-18c0-6.5 8-10.5 21-10.5Z', 'facialHair', HOLES)],
    chin: [area('M123 176c5-4 11-5 17-5s12 1 17 5c2 12-4 23-17 24-13-1-19-12-17-24Z', 'facialHair')],
    pencil: [area('M114 149c7-8 17-11 26-7 9-4 19-1 26 7-8-3-17-4-26 0-9-4-18-3-26 0Z', 'facialHair')],
    sideburns: both([area('M84 98c8 2 11 10 11 22 0 11 2 20 7 27-9-2-16-9-18-19Z', 'facialHair')])
};

const AVIATOR = 'M87 100c13-5 32-5 45 0 3 20-8 35-22 35-16 0-26-14-23-35Z';
const CAT_EYE = 'M80 92c16 6 34 5 51 7 4 0 5 3 4 7-3 17-13 25-25 25-15 0-23-9-25-25-.4-4-2-9-5-14Z';
const GLASSES = {
    hearts: [
        line('M89 107l-10-3M191 107l10-3M132 108c5-4 11-4 16 0', 'accessories', 4),
        ...[111, 169].flatMap(x => [area(heart(x, 113, 1.18), 'accessories'), shadow(heart(x, 113, .92), .28)]),
        line('M99 103c1-3 4-5 7-5M157 103c1-3 4-5 7-5', 'white', 3, .75)
    ],
    catEye: [line('M133 106c4-3 10-3 14 0', 'accessories', 4), ...both([area(CAT_EYE, 'white', alpha(.18)), line(CAT_EYE, 'accessories', 5)])],
    aviator: [
        line('M89 103l-10-1M191 103l10-1M130 101c6-3 14-3 20 0M133 110c4-3 10-3 14 0', 'accessories', 3),
        ...both([shadow(AVIATOR, .8), area('M92 103c8-3 18-4 27-3L98 127c-6-6-8-15-6-24Z', 'white', alpha(.16)), line(AVIATOR, 'accessories', 3)])
    ],
    square: [
        line('M89 107l-10-3M191 107l10-3M133 109c4-3 10-3 14 0', 'accessories', 3.5),
        ...both([line('M97 95h28q8 0 8 8v17q0 10-10 10H99q-10 0-10-10v-17q0-8 8-8Z', 'accessories', 3.5)])
    ]
};

const FRECKLES = both([[104, 134], [111, 139], [118, 133], [97, 139], [108, 145]].map(([x, y]) => dot(x, y, 1.9, 'black', alpha(.24))));
const BLUSH = both([el('ellipse', { cx: '104', cy: '139', rx: '12', ry: '7.5', fill: '#ff5a7a', 'fill-opacity': '.32' })]);
const DETAIL = {
    freckles: FRECKLES,
    blush: BLUSH,
    frecklesBlush: [...BLUSH, ...FRECKLES],
    mole: [dot(167, 146, 2.4, 'black', alpha(.55))],
    cheekHeart: [area(heart(174, 138, .42), '#f43f5e')],
    bandage: [el('g', { transform: 'rotate(-18 174 138)' }, [
        el('rect', { x: '159', y: '132', width: '30', height: '12', rx: '6', fill: '#e9b98f', stroke: '#b9794a', 'stroke-width': '1.5' }),
        el('rect', { x: '168', y: '132', width: '12', height: '12', fill: '#c98a5b' })
    ])]
};
const EARRING = {
    hoop: both([line('M79 133a8.5 8.5 0 1 0 .1 0', '#f5b93b', 3)]),
    stud: both([dot(79, 131, 3.8, '#f8fafc'), dot(78, 130, 1.4, 'white')]),
    drop: both([dot(79, 131, 2.4, '#f5b93b'), area('M79 134c5 7 7 10 7 14a7 7 0 0 1-14 0c0-4 2-7 7-14Z', '#38bdf8')]),
    heart: both([dot(79, 130, 2, '#f5b93b'), area(heart(79, 141, .42), '#f43f5e')])
};
const EXTRA = {
    catEars: both([area('M88 56C82 32 86 14 92 4c14 6 26 16 33 30Z', 'extra'), area('M94 46c-3-12-2-21 1-28 7 4 13 10 18 17Z', '#fda4af')]),
    bow: [
        area('M172 38c-16-16-28-18-31-13-3 7 2 24 8 30 5 4 14-3 23-13Z', 'extra'),
        area('M172 38c7-21 17-29 22-26 6 4 9 21 6 29-3 6-14 5-28 1Z', 'extra'),
        line('M168 40c-8-3-14-4-19-3M177 37c5-6 10-9 15-10', 'black', 2.2, .2),
        dot(172, 40, 7, 'extra'), dot(172, 40, 7, 'black', alpha(.16))
    ],
    crown: [
        area('M104 40 97 6l21 15L140 0l22 21 21-15-7 34c-24-7-48-7-72 0Z', '#fbbf24'),
        area('M104 40c24-7 48-7 72 0l-1.5 8c-23-7-46-7-69 0Z', '#f59e0b'),
        dot(140, 24, 4.5, '#f43f5e'), dot(116, 29, 3, '#38bdf8'), dot(164, 29, 3, '#38bdf8')
    ],
    flower: [...[[0, -10], [9.5, -3], [6, 8], [-6, 8], [-9.5, -3]].map(([x, y]) => dot(182 + x, 48 + y, 8, 'extra')), dot(182, 48, 5.5, '#fde047')],
    headphones: [
        line('M80 104C74 48 100 20 140 20s66 28 60 84', 'extra', 9),
        line('M84 90C84 46 106 27 140 27s56 19 56 63', 'black', 2, .14),
        ...both([area('M72 92h9q7 0 7 8v32q0 8-7 8h-9q-9-3-9-13v-22q0-10 9-13Z', 'extra'), shadow('M81 92q7 0 7 8v32q0 8-7 8Z', .25)])
    ]
};

// Estampas: brancas, no espaço de 109,68 × 42 da camiseta (centro em 54,8 × 21).
const PRINT = {
    heart: [area(heart(55, 23, 1.05), 'white')],
    // Uma metade em cada um: lado a lado, o casal completa o coração.
    halfLeft: [area('M55 41C32 25 28 15 33 7c5-7 17-5 22 5l-4 7 7 6-6 7Z', 'white')],
    halfRight: [area('M55 41C78 25 82 15 77 7c-5-7-17-5-22 5l-4 7 7 6-6 7Z', 'white')],
    cat: [area('M35 4c6 1 11 4 14 8h12c3-4 8-7 14-8 1 6 1 11-1 15 2 13-7 21-19 21s-21-8-19-21c-2-4-2-9-1-15Z'
        + 'm11 17a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2Zm18 0a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2Zm-12 8 3 3 3-3Z', 'white', HOLES)],
    moon: [area('M58 3a18 18 0 1 0 14 27A16 16 0 0 1 58 3Z', 'white'), area('m74 5 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z', 'white')],
    infinity: [line('M55 21c-6-8-11-11-16-11a11 11 0 0 0 0 22c5 0 10-3 16-11s11-11 16-11a11 11 0 0 1 0 22c-5 0-10-3-16-11Z', 'white', 5)]
};

export const HAIR_WITH_BACK = new Set(Object.keys(HAIR).filter(id => HAIR[id].back));

// A DiceBear desenha cada parte com a origem num ponto próprio; as peças acima usam o quadro inteiro.
const variants = (drawings, x = 0, y = 0) => Object.fromEntries(Object.entries(drawings)
    .map(([id, elements]) => [id, { elements: x || y ? [el('g', { transform: `translate(${-x} ${-y})` }, elements)] : elements }]));
const newPart = drawings => ({ width: 280, height: 280, probability: 0, variants: variants(drawings) });
const only = (drawings, side) => Object.fromEntries(Object.entries(drawings).filter(([, hair]) => hair[side]).map(([id, hair]) => [id, hair[side]]));

// O Avataaars com as peças do Elo. Devolve outro estilo: o original continua desenhando quem não usa nenhuma.
export const withEloPieces = style => {
    const { components, canvas } = style;
    const more = (part, extra) => ({ ...components[part], variants: { ...components[part].variants, ...extra } });
    const layer = name => ({ name, type: 'component', attributes: {} });
    // O brinco vem depois do cabelo: atrás dele, sumiria em todo cabelo comprido.
    const before = { eyes: ['detail'], facialHair: ['earring', 'extra'] };
    return {
        ...style,
        colors: { ...style.colors, extra: style.colors.hat },
        components: {
            ...components,
            top: more('top', variants(only(HAIR, 'front'), 8, 0)),
            facialHair: more('facialHair', variants(BEARD, 81, 98)),
            accessories: more('accessories', variants(GLASSES, 75.77, 46)),
            clothesGraphic: more('clothesGraphic', variants(PRINT)),
            hairBack: newPart(only(HAIR, 'back')), detail: newPart(DETAIL), earring: newPart(EARRING), extra: newPart(EXTRA)
        },
        canvas: { ...canvas, elements: [layer('hairBack'), ...canvas.elements.flatMap(item => [...(before[item.name] || []).map(layer), item])] }
    };
};
