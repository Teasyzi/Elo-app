// Esqueleto e proporção do boneco do Elo.
//
// As formas são desenhadas num boneco "baixinho" (espaço de desenho, em metros, T-pose, olhando para +Z,
// esquerda dele = +X) e levadas para a proporção final por toWorld(): pernas e braços mais compridos e a
// cabeça um pouco menor. Assim dá para ajustar a proporção sem redesenhar nenhuma roupa.

import { smoothstep } from './sdf.mjs';

const LEGS = 1.5, TORSO = 1.16, ARMS = 1.3, HEAD = 0.8, WIDTH = 0.94;
const NECK = [0, -0.028, 0.004]; // a cabeça desce um pouco: pescoço curto

const height = y => (y < 0.1 ? y : y < 0.47 ? 0.1 + (y - 0.1) * LEGS : 0.1 + 0.37 * LEGS + (y - 0.47) * TORSO);
const CHIN = 0.86;
export const bodyToWorld = ([x, y, z]) => {
    const a = Math.abs(x), m = y < 0.16 ? 0.97 : WIDTH;
    const wide = a < 0.115 ? a * m : 0.115 * m + (a - 0.115) * (y > 0.66 ? ARMS : m);
    return [Math.sign(x) * wide, y > 0.66 && a > 0.12 ? height(0.765) + (y - 0.765) : height(y), z * m];
};
// Caminho de volta: de metros para o espaço de desenho (é onde os pesos são calculados).
export const bodyFromWorld = ([x, y, z], onNeck = false) => {
    const up = y - (onNeck ? NECK[1] * 0.7 : 0), drawn = up < 0.1 ? up : up < 0.1 + 0.37 * LEGS ? 0.1 + (up - 0.1) / LEGS : 0.47 + (up - 0.1 - 0.37 * LEGS) / TORSO;
    const m = drawn < 0.16 ? 0.97 : WIDTH, a = Math.abs(x), high = drawn > 0.66 || (a > 0.12 && up > height(0.765) - 0.12);
    const wide = a < 0.115 * m ? a / m : 0.115 + (a - 0.115 * m) / (high ? ARMS : m);
    return [Math.sign(x) * wide, high && wide > 0.12 ? 0.765 + (up - height(0.765)) : drawn, z / m];
};
export const headToWorld = ([x, y, z]) => [x * HEAD + NECK[0], height(CHIN) + (y - CHIN) * HEAD + NECK[1], z * HEAD + NECK[2]];
export const NECK_DROP = NECK;

// Juntas no espaço de desenho.
const DESIGN = {
    Root: [0, 0, 0], Body: [0, 0.47, 0], Hips: [0, 0.47, 0], Abdomen: [0, 0.53, 0], Torso: [0, 0.61, 0], Chest: [0, 0.7, 0], Neck: [0, 0.82, 0], Head: [0, 0.875, 0],
    ShoulderL: [0.04, 0.775, 0], UpperArmL: [0.115, 0.765, 0], LowerArmL: [0.24, 0.765, 0], WristL: [0.365, 0.765, 0],
    UpperLegL: [0.078, 0.45, 0], LowerLegL: [0.084, 0.265, 0.004], FootL: [0.084, 0.075, -0.012]
};
export const PARENT = { Root: null, Body: 'Root', Hips: 'Body', Abdomen: 'Hips', Torso: 'Abdomen', Chest: 'Torso', Neck: 'Chest', Head: 'Neck' };
for (const s of ['L', 'R']) {
    Object.assign(PARENT, {
        [`Shoulder${s}`]: 'Chest', [`UpperArm${s}`]: `Shoulder${s}`, [`LowerArm${s}`]: `UpperArm${s}`, [`Wrist${s}`]: `LowerArm${s}`,
        // Diferente dos modelos do Quaternius, aqui o pé é filho da canela (lá é solto, preso na raiz).
        [`UpperLeg${s}`]: 'Body', [`LowerLeg${s}`]: `UpperLeg${s}`, [`Foot${s}`]: `LowerLeg${s}`
    });
}
export const BONES = Object.keys(PARENT); // a ordem é a dos índices gravados nas malhas
export const JOINTS = {};
for (const [name, p] of Object.entries(DESIGN)) {
    const w = name === 'Head' ? headToWorld(p) : bodyToWorld(p);
    if (name === 'Neck') { w[1] += NECK[1]; w[2] += NECK[2]; }
    JOINTS[name] = w;
    if (name.endsWith('L')) JOINTS[name.replace(/L$/, 'R')] = [-w[0], w[1], w[2]];
}

// ---------- Pesos (espaço de desenho) ----------
// blend([[osso, posição]...]): ao longo de um eixo, mistura suave entre ossos vizinhos.
const blend = stops => v => {
    for (let i = 0; i < stops.length - 1; i++) {
        const [a, pa] = stops[i], [b, pb] = stops[i + 1];
        if (v > pb) continue;
        const k = smoothstep(pa, pb, v);
        return k <= 0 ? [[a, 1]] : k >= 1 ? [[b, 1]] : [[a, 1 - k], [b, k]];
    }
    return [[stops[stops.length - 1][0], 1]];
};
const scale = (list, k) => list.map(([bone, w]) => [bone, w * k]);
const spine = blend([['Hips', 0.47], ['Abdomen', 0.56], ['Torso', 0.65], ['Chest', 0.74]]);
const neck = blend([['Chest', 0.79], ['Neck', 0.83], ['Head', 0.89]]);
const veil = blend([['Chest', 0.85], ['Head', 0.96]]);
const armOf = {}, legOf = {};
for (const s of ['L', 'R']) {
    armOf[s] = blend([['Chest', 0.07], [`Shoulder${s}`, 0.1], [`UpperArm${s}`, 0.15], [`UpperArm${s}`, 0.22], [`LowerArm${s}`, 0.264], [`LowerArm${s}`, 0.335], [`Wrist${s}`, 0.375]]);
    legOf[s] = blend([[`Foot${s}`, 0.07], [`LowerLeg${s}`, 0.1], [`LowerLeg${s}`, 0.23], [`UpperLeg${s}`, 0.3], [`UpperLeg${s}`, 0.39], ['Hips', 0.49]]);
}
const arm = x => armOf[x > 0 ? 'L' : 'R'](Math.abs(x));
const leg = (x, y) => {
    const seam = 0.002 + 0.028 * smoothstep(0.37, 0.42, y), left = smoothstep(-seam, seam, x); // abaixo do gancho cada perna é só dela
    return [...(left > 0 ? scale(legOf.L(y), left) : []), ...(left < 1 ? scale(legOf.R(y), 1 - left) : [])];
};
export const WEIGHTS = {
    head: () => [['Head', 1]],
    chest: () => [['Chest', 1]],
    neck: (x, y) => neck(y),
    veil: (x, y) => veil(y), // o véu acompanha a cabeça e pousa nos ombros
    arm,
    spine: (x, y) => spine(y), // faixas e cintos: só o tronco, sem repuxar com o braço
    // Camisa: tronco embaixo, braço na manga.
    torso: (x, y) => {
        const a = Math.abs(x), k = smoothstep(0.1, 0.155, a) * Math.max(smoothstep(0.68, 0.73, y), smoothstep(0.17, 0.19, a));
        return k >= 1 ? arm(x) : k <= 0 ? spine(y) : [...scale(spine(y), 1 - k), ...scale(arm(x), k)];
    },
    leg,
    hips: () => [['Hips', 1]],
    // Capa: presa no peito, solta para baixo; na barra acompanha um pouco as pernas.
    cape: (x, y) => { const k = smoothstep(0.42, 0.2, y) * 0.4, left = smoothstep(-0.09, 0.09, x); return [...scale(spine(y), 1 - k), ['UpperLegL', k * left], ['UpperLegR', k * (1 - left)]]; },
    // Capa das skins do Blender: a barra acompanha a canela, para o calcanhar não furar o pano na corrida.
    mantle: (x, y) => { const k = smoothstep(0.4, 0.19, y) * 0.62, left = smoothstep(-0.1, 0.1, x); return [...scale(spine(y), 1 - k), ['LowerLegL', k * left], ['LowerLegR', k * (1 - left)]]; },
    foot: x => [[`Foot${x > 0 ? 'L' : 'R'}`, 1]],
    boot: (x, y) => (y > 0.11 ? leg(x, y) : [[`Foot${x > 0 ? 'L' : 'R'}`, 1]]),
    // Macacão de pelúcia: a barriga não vai com o braço, e a barra acompanha as coxas.
    plush: (x, y, z) => {
        if (y < 0.5) return WEIGHTS.skirt(x, y, z);
        const a = Math.abs(x), k = smoothstep(0.1, 0.155, a) * Math.max(smoothstep(0.66, 0.725, y), smoothstep(0.19, 0.21, a));
        return k >= 1 ? arm(x) : k <= 0 ? spine(y) : [...scale(spine(y), 1 - k), ...scale(arm(x), k)];
    },
    // Saia: segue o quadril em cima e as coxas na barra, mais na frente (cobre os joelhos ao sentar) que atrás.
    // Saia longa: do joelho para baixo segue a canela, para cair de novo quando a pessoa senta.
    skirt: (x, y, z) => {
        const k = smoothstep(0.5, 0.34, y) * (0.42 + 0.5 * smoothstep(-0.06, 0.1, z)), left = smoothstep(-0.09, 0.09, x), shin = smoothstep(0.3, 0.2, y) * 0.85;
        return [['Hips', 1 - k], ...[['L', left], ['R', 1 - left]].flatMap(([s, side]) => [[`UpperLeg${s}`, k * side * (1 - shin)], [`LowerLeg${s}`, k * side * shin]])];
    }
};
