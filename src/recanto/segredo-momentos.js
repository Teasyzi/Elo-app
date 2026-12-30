// O segredo do Recanto: onde a árvore fica, o fio que sai da plantação e os três momentos em que a câmera anda sozinha.
// Cada momento diz, no segundo t, de onde e para onde a câmera olha (from, to, fov) e como está a árvore (tree, ver segredo-arvore.js).
import * as THREE from 'three';
import { V, clamp, mix } from './segredo-pecas.js';

export const TREE = { x: 14.2, z: -10.4 };
export const DOOR_AT = { x: 14.2, z: -7.2 };  // onde a pessoa para na frente da porta
export const THREAD = new THREE.CatmullRomCurve3([[3.3, 4.6], [4.6, 3.4], [6.6, 2.5], [8.4, 0.9], [9.4, -1.4], [9.2, -3], [9, -5.2], [10.2, -7.2], [12.4, -7.7], [13.4, -7.75],
    [13.95, -7.78, 0.12], [14.12, -8, 0.21], [14.2, -8.62, 0.22]].map(([x, z, y = 0.035]) => V(x, y, z)));

// Câmeras paradas do desenho. O chão da sala fica em ROOM.
export const ROOM = { x: 200, z: 200 };
export const POSES = {
    door: { from: [13.9, 1.75, -4.35], to: [14.2, 1.42, -8.8], fov: 38 },
    meet: { from: [13.95, 1.75, -3.35], to: [14.2, 1.28, -8.4], fov: 40 },
    talk: { from: [13.98, 1.6, -3.45], to: [14.2, 0.12, -8.4], fov: 38 },
    asks: { from: [14.35, 1.5, -3.9], to: [15.35, 0.95, -8.4], fov: 40 }, // o Nó à esquerda: a lista dos pedidos fica à direita
    face: { from: [13.72, 1, -4.85], to: [14.72, 0.33, -7.5], fov: 36 },
    awake: { from: [13.1, 3.1, 3.4], to: [14.3, 4.55, -10], fov: 54 },
    room: { from: [200.5, 2.25, 205.1], to: [200.72, 1.65, 199], fov: 46 },
    scissors: { from: [200.75, 1.75, 200.15], to: [201.03, 0.66, 199.12], fov: 30 }
};
// O desenho foi feito deitado. Com a tela em pé, abre a lente para continuar cabendo pelo menos 3/4 da largura de uma tela 16:9.
export const poseFor = (pose, aspect) => {
    const wide = Math.tan(pose.fov * Math.PI / 360) * 16 / 9 * 0.62, tall = Math.atan(wide / aspect) * 360 / Math.PI;
    return { ...pose, fov: Math.min(74, Math.max(pose.fov, tall)) };
};

const ease = k => { const c = clamp(k); return c * c * (3 - 2 * c); };
const path = points => { const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p)), false, 'centripetal'); return k => curve.getPoint(ease(k)).toArray(); };
// Tremor de cada batida, para a porta e o laço.
export const shake = (t, knocks) => knocks.reduce((sum, q) => sum + (t > q && t < q + 0.22 ? Math.sin((t - q) * 70) * Math.exp(-(t - q) * 14) : 0), 0);

const FIELD = { from: [3, 8.8, 15.6], to: [3, 0, 6] };
const open = { from: path([[13.9, 1.9, -5.2], [13.2, 3.2, -1.5], [9.5, 6.6, 8], [5, 8.6, 14.4], FIELD.from]), to: path([[14.2, 1.55, -8.8], [13.9, 2.6, -9], [10.5, 2.2, -5], [5, 0.4, 3.6], FIELD.to]) };
const spark = { from: path([FIELD.from, [7, 7.2, 8.5], [11.5, 3.8, 0.5], POSES.door.from]), to: path([FIELD.to, [8, 0.2, 0], [12, 0.9, -6.5], POSES.door.to]) };
const wake = { from: path([[13.5, 2.6, 0.6], POSES.awake.from]), to: path([[14.2, 3.9, -10], POSES.awake.to]) };
const KNOCKS = [4.1, 4.45, 4.8];

export const CLIPS = {
    // A árvore pisca, e a câmera desce pelo fio até a plantação.
    open: { seconds: 6, at: t => ({ from: open.from((t - 1.3) / 4.4), to: open.to((t - 1.3) / 4.4), fov: 38, tree: { light: t < 1.25 ? Math.max(0, Math.sin(t * 5.2)) * 0.9 : 0, thread: 0.4 } }) },
    // A faísca corre pelo fio até a porta, a janela acende e alguém bate três vezes. day: a hora vai escurecendo.
    spark: {
        seconds: 6, knocks: KNOCKS,
        at: t => {
            const light = ease((t - 3.05) / 0.5);
            return { from: spark.from(t / 3.5), to: spark.to(t / 3.5), fov: 38, run: ease(t / 3.1) * 1.06, day: mix(0.66, 0.738, ease(t / 3.4)), tree: { light: Math.max(0.05, light), thread: 0.4 + 0.45 * light } };
        }
    },
    // A árvore acorda: o fio acende, a copa cresce, as lanternas acendem e as pétalas caem.
    wake: {
        seconds: 7,
        at: t => ({
            from: wake.from(t / 5), to: wake.to(t / 5), fov: 54, petals: ease((t - 2.6) / 1.8),
            tree: { crown: clamp((t - 1.7) / 2.4), light: ease(t / 0.8) * 0.6 + 0.4, thread: 0.35 + 0.9 * ease(t / 1.4), lanterns: Math.max(0, (t - 3) / 1.6) * 1.2, magic: 0.8 + 0.55 * Math.max(0, Math.sin(Math.PI * clamp((t - 1.7) / 2.6))) }
        })
    }
};
