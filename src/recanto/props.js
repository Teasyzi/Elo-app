// Recanto do Elo · objetos na mão do personagem: regador, enxada, foice, saquinho de sementes e o caixote de carregar a
// colheita. Os modelos vêm do Blender (scripts/blender/tools.py → models/tools.glb), em metros, com a mão na origem e o
// cabo ao longo do eixo Z (ver PROP_GRIP em character-gltf.js, que vira esse eixo para dentro do punho fechado).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { thing } from './things.js';

const MODELS = { can: 'HandCan', hoe: 'HandHoe', sickle: 'HandSickle', seeds: 'HandSeeds', crate: 'HandCrate', rod: 'HandRod', rod1: 'HandRodFibra', rod2: 'HandRodCarbono', hammer: 'HandHammer', tongs: 'HandTongs', broom: 'HandBroom', tray: 'HandTray' };
// Colheita empilhada no caixote: a cor e o emoji vêm do item.
let heapShape = null;
const heapGeometry = () => (heapShape ||= mergeGeometries([[-0.11, 0.05, 0.055], [0, 0.06, 0.06], [0.11, 0.05, 0.055], [-0.1, 0.05, -0.055], [0.01, 0.055, -0.06], [0.115, 0.05, -0.05], [-0.05, 0.11, 0], [0.06, 0.11, 0.005]].map(([x, y, z]) => new THREE.SphereGeometry(0.062, 10, 8).translate(x, y, z))));

const emojiTextures = new Map();
const emojiTexture = emoji => {
    if (!emojiTextures.has(emoji)) {
        const c = document.createElement('canvas');
        c.width = c.height = 96;
        const g = c.getContext('2d');
        g.font = '72px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(emoji, 48, 54);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        emojiTextures.set(emoji, tex);
    }
    return emojiTextures.get(emoji);
};

export function makeProp(id) {
    if (!MODELS[id]) return null;
    const g = thing(MODELS[id], { seeThrough: true });
    g.name = `prop:${id}`;
    if (id !== 'crate') return g;
    const heap = new THREE.Mesh(heapGeometry(), new THREE.MeshLambertMaterial({ color: '#f97316' }));
    heap.name = 'heap'; heap.userData.character = true;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    label.scale.setScalar(0.2); label.position.set(0, 0.2, 0); label.name = 'label';
    g.add(heap, label);
    return g;
}

// Caixote: pinta o monte com a cor da colheita e põe o emoji em cima.
export function fillCrate(crate, { emoji = '', color = '#f97316' } = {}) {
    const heap = crate.getObjectByName('heap');
    if (heap) heap.material.color.set(color);
    const label = crate.getObjectByName('label');
    if (label) {
        label.material.map = emoji ? emojiTexture(emoji) : null;
        label.material.needsUpdate = true;
        label.visible = !!emoji;
    }
}
