// Recanto do Elo: trabalhos dos moradores da vila, descritos pelas mãos (a conta é a da enxada, src/recanto/hoe-anim.js).
// Medidas do boneco do Elo, em metros. R e h: mão direita e para onde o cabo aponta. L e l: a mão esquerda, quando segura
// outra ferramenta. O primeiro e o último momento são iguais, para o movimento se repetir sem tranco.

// Martelar na bigorna: dois tempos por golpe, com o ferro em brasa parado na tenaz.
export const HAMMER = {
    name: 'Hammer', legs: 'Chop', scale: 1, spread: 0.2,
    keys: [
        { t: 0, R: [-0.2, 1.1, 0.13], h: [0.12, 0.85, 0.35], L: [0.15, 0.83, 0.25], l: [-0.42, -0.1, 1], pitch: 8, head: 12 },
        { t: 0.34, R: [-0.21, 1.17, 0.07], h: [0.1, 0.95, 0.05], L: [0.15, 0.83, 0.25], l: [-0.42, -0.1, 1], pitch: 3, head: 14 },
        { t: 0.5, R: [-0.12, 0.88, 0.26], h: [0.22, -0.06, 1], L: [0.15, 0.82, 0.25], l: [-0.42, -0.1, 1], pitch: 20, head: 8 },
        { t: 0.58, R: [-0.12, 0.91, 0.26], h: [0.22, 0.1, 1], L: [0.15, 0.825, 0.25], l: [-0.42, -0.1, 1], pitch: 19, head: 8 },
        { t: 0.95, R: [-0.2, 1.1, 0.13], h: [0.12, 0.85, 0.35], L: [0.15, 0.83, 0.25], l: [-0.42, -0.1, 1], pitch: 8, head: 12 }
    ]
};

// Varrer: a palha corre no chão da direita para a esquerda e volta um pouco levantada.
export const SWEEP = {
    name: 'Sweep', legs: 'Idle', scale: 1, spread: 0.23,
    keys: [
        { t: 0, R: [-0.13, 0.95, 0.19], h: [-0.2, -0.93, 0.36], pitch: 6, head: 12 },
        { t: 0.12, R: [-0.12, 0.94, 0.2], h: [-0.2, -0.93, 0.32], pitch: 8, head: 12 },
        { t: 0.75, R: [-0.02, 0.94, 0.22], h: [0.27, -0.93, 0.26], pitch: 13, head: 8 },
        { t: 0.9, R: [-0.02, 0.97, 0.22], h: [0.28, -0.91, 0.38], pitch: 9, head: 8 },
        { t: 1.35, R: [-0.13, 0.98, 0.19], h: [-0.2, -0.91, 0.46], pitch: 6, head: 12 },
        { t: 1.5, R: [-0.13, 0.95, 0.19], h: [-0.2, -0.93, 0.36], pitch: 6, head: 12 }
    ]
};
