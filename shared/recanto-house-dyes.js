// Recanto do Elo · cores dos móveis (dado puro). Cada móvel tem de uma a quatro partes que mudam de cor. A parte é achada na
// pintura pela cor que ela tem no modelo: [nome, cor na pintura, folga, pálida]. Pálida: tecido estampado, em que a cor se
// mistura com branco (xadrez, listra, bolinha); o claro do desenho continua claro. Sem nome: cor parecida que não pode mudar.
// No save, item.c = ['#rrggbb' | '', …] na ordem das partes ('' = cor de origem). A conta fica em src/recanto/painted.js.

export const HOUSE_DYES = [
    ['#f7f3ec', 'Branco'], ['#ecd9b8', 'Creme'], ['#f4c343', 'Amarelo'], ['#ee8f4d', 'Laranja'], ['#d8463f', 'Vermelho'],
    ['#f2a0b6', 'Rosa'], ['#d94f8a', 'Pink'], ['#8f2f4a', 'Vinho'], ['#c0a4e6', 'Lilás'], ['#6f4bb2', 'Roxo'],
    ['#93c8ee', 'Azul claro'], ['#3a74cf', 'Azul'], ['#2b3a67', 'Marinho'], ['#36a9a6', 'Turquesa'], ['#9edfc4', 'Menta'],
    ['#4f9c55', 'Verde'], ['#8a8f47', 'Oliva'], ['#c08a50', 'Mel'], ['#74462a', 'Nogueira'], ['#9aa1ad', 'Cinza'], ['#34343f', 'Preto']
];

const MEL = '#be874e', NOGUEIRA = '#845334', MENTA = '#75ada2';
export const FURNITURE_PARTS = {
    wardrobe: [['Portas', '#d07e8e'], ['Madeira', '#b37d4a'], ['Painéis', '#fff0da', .13]],
    bed_single: [['Colcha', '#6bad99', .2, 1], ['Madeira', MEL], ['Almofada', '#e56f86', .2, 1]],
    bed_double: [['Retalhos', '#d26b7c', .11, 1], ['Madeira', NOGUEIRA]],
    bed_king: [['Cama', '#366f83'], ['Manta', '#c49034']],
    bed_bunk: [['Colcha de cima', '#445590', .25], ['Colcha de baixo', '#ee8254', .14, 1], ['Madeira', MEL]],
    nightstand: [['Madeira', MEL], ['Gaveta', '#decfbf', .14]],
    nightstand2: [['Pintura', '#71a59b'], ['Gavetas', '#e4d5c4', .16], ['Madeira', MEL]],
    drawer: [['Madeira', '#915d39'], ['Gavetas', '#f2e3d1', .14]],
    drawer_tall: [['Madeira', MEL], ['Gaveta verde', '#84c4b5', .16], ['Gaveta azul', '#9ac4de', .16], ['Gaveta rosa', '#e990a0']],
    desk: [['Madeira', MEL], ['Lateral', '#e5d6c5', .14], ['Gaveta azul', '#8db1cc'], ['Gaveta rosa', '#dd8797']],
    couch_small: [['Tecido', '#de8d97', .32], ['Almofada e pés', '#d09a45', .24]],
    couch_medium: [['Tecido', '#328588', .34], ['Almofadas e pés', '#d8974a', .24]],
    couch_large: [['Tecido', '#c66458', .17], ['Almofada verde', '#78aca2'], ['Almofada amarela', '#d69d48', .2]],
    couch_l: [['Tecido', '#e0d2c2', .3], ['Manta', '#7fa7c7', .2], ['Almofada verde', '#569183', .22], ['Almofada amarela', '#d09a45', .22]],
    sofa_classic: [['Tecido', '#9c3a53', .24], ['Madeira', NOGUEIRA, .2], ['Rolinhos e botões', '#e5b042', .22]],
    table_small: [['Madeira', MEL]],
    chair: [['Madeira', MEL, .14], ['Assento', '#cdaa79', .2]],
    chair2: [['Pintura', '#eee1d0', .17], ['Almofada', '#d76d81', .2, 1]],
    bookshelf: [['Madeira', '#ab7745']],
    shelf: [['Madeira', '#6e422a', .2], ['Televisão', '#d48191', .2]],
    fireplace: [['Tijolos e prateleira', '#9d6147', .3], ['Moldura', '#ddcbb9', .24]],
    fridge: [['Pintura', '#86c1b6']],
    oven: [['Pintura', '#decfbf', .16], ['Tampo', '#4b4d5d', .3]],
    sink: [['Pintura', MENTA], ['Cortina', '#d8606e', .18, 1], ['Tampo', MEL]],
    counter: [['Pintura', MENTA], ['Gavetas', '#f0e2ce', .14], ['Madeira', '#b98850']],
    cabinet: [['Pintura', MENTA], ['Porta', '#eedecb', .13], ['Madeira', '#b28048']],
    table_large: [['Madeira', '#865435'], ['Toalha', '#d2657e', .2, 1]],
    stool: [['Assento', '#d8564f', .2, 1], ['Madeira', MEL]],
    trash: [['Lata', '#e89c97', .2], ['Tampa', '#9fb0c0', .18]],
    toilet: [['Tampa', '#cb9257'], ['Louça', '#e5e0dd', .12]],
    bath_sink: [['Pintura', '#a494c2'], ['Portas', '#f1e2d0', .12], ['Madeira', MEL]],
    bathtub: [['Pintura', '#ea96a2', .22], ['Pés e torneira', '#be8c45']],
    shower: [['Azulejo verde', '#7fc9c4', .16, 1], ['Azulejo rosa', '#e79aa6', .16, 1]],
    washer: [['Pintura', '#eeeae6', .22], ['Painel', '#87aac5', .2]],
    carpet: [['Fundo', '#c54e58', .24], ['Losango', '#3f9b93', .24]],
    carpet_big: [['Borda', '#8fd3ba', .2, 1], ['Flores', '#e18fa5', .18, 1]],
    carpet_round: [['Rosa', '#d96b83', .2, 1], ['Amarelo', '#e4ac3e', .22], ['Verde', '#6dc3ad', .2]],
    plant_small: [['Vaso', '#c8755b', .2], ['Flor', '#e46e98', .2]],
    plant: [['Cesto', '#b08552', .2]],
    plant_wide: [['Vaso', '#398280', .28]],
    plant_big: [['Vaso', '#e7d8c6', .13], ['Faixas', '#ac4f64', .2]],
    lamp_floor: [['Cúpula', '#fae2b9', .34], ['Franja', '#dd6c85', .2], ['Madeira', '#ca9352', .18]],
    lamp_small: [['Chapéu', '#e85750', .24]],
    lamp_stand: [['Lanterna', '#fed2a4', .24], ['Bambu', '#a6b458', .24], ['Base', '#995c3f', .16]]
};

const HEX = /^#[0-9a-f]{6}$/;
// Só cores de verdade, uma por parte que o móvel tem; devolve null quando está tudo na cor de origem.
export const cleanDye = (id, raw) => {
    const parts = FURNITURE_PARTS[id] || [];
    const list = parts.map((_, i) => (Array.isArray(raw) && HEX.test(raw[i]) ? raw[i] : ''));
    return list.some(Boolean) ? list : null;
};
