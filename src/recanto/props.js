// Recanto do Elo · objetos na mão do personagem (Bloco E1): regador, enxada, foice, saquinho de sementes
// e o caixote de carregar a colheita. Feitos em código (low poly, cores chapadas), medidos em metros do mundo.
// O "cabo" de cada ferramenta fica ao longo do eixo Z local, com a mão na origem (ver HAND_GRIP em
// character-gltf.js, que vira esse eixo para dentro do punho fechado).

import * as THREE from 'three';

const mats = new Map();
const mat = color => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
    return mats.get(color);
};
const mesh = (geo, color, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
};

const WOOD = '#a8754a', WOOD_DARK = '#7c4f2c', METAL = '#9aa5b1', METAL_DARK = '#64748b';

const builders = {
    // Regador: a mão segura a alça de trás (como uma jarra); o corpo fica na frente (+Z), o bico sobe para a frente.
    can() {
        const g = new THREE.Group();
        g.add(mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.17, 10), '#38b2ac', 0, -0.06, 0.13));
        g.add(mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.022, 10), '#2c8f8a', 0, 0.026, 0.13));
        g.add(mesh(new THREE.CylinderGeometry(0.097, 0.097, 0.02, 10), '#2c8f8a', 0, -0.14, 0.13));
        const dir = new THREE.Vector3(0, Math.sin(0.6), Math.cos(0.6));
        const spout = mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.22, 6), '#38b2ac', 0, -0.058, 0.3);
        spout.rotation.x = Math.PI / 2 - 0.6;
        g.add(spout);
        const tip = new THREE.Vector3(0, -0.12, 0.21).addScaledVector(dir, 0.22);
        const rose = mesh(new THREE.CylinderGeometry(0.034, 0.014, 0.035, 8), '#2c8f8a', tip.x, tip.y, tip.z);
        rose.rotation.x = Math.PI / 2 - 0.6;
        g.add(rose);
        const handle = mesh(new THREE.TorusGeometry(0.06, 0.012, 5, 12, Math.PI), '#2c8f8a', 0, -0.05, 0.06);
        handle.rotation.set(0, -Math.PI / 2, Math.PI / 2);
        g.add(handle);
        return g;
    },
    // Enxada: cabo comprido para a frente (+Z) e a lâmina na ponta, virada para baixo.
    hoe() {
        const g = new THREE.Group();
        const stick = mesh(new THREE.CylinderGeometry(0.017, 0.02, 1.3, 6), WOOD, 0, 0, 0.5);
        stick.rotation.x = Math.PI / 2;
        g.add(stick);
        g.add(mesh(new THREE.BoxGeometry(0.18, 0.15, 0.016), METAL, 0, -0.085, 1.13));
        g.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.06), METAL_DARK, 0, 0, 1.13));
        return g;
    },
    // Foice: cabo curto e a lâmina curva saindo da ponta.
    sickle() {
        const g = new THREE.Group();
        const stick = mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.18, 6), WOOD_DARK, 0, 0, 0.04);
        stick.rotation.x = Math.PI / 2;
        g.add(stick);
        const blade = mesh(new THREE.TorusGeometry(0.12, 0.012, 4, 14, Math.PI * 1.15), METAL, 0, -0.11, 0.13);
        blade.rotation.set(0, Math.PI / 2, -0.4);
        blade.scale.set(1, 1, 2.2);
        g.add(blade);
        return g;
    },
    // Saquinho de sementes (estopa) amarrado em cima, pendurado embaixo da mão.
    seeds() {
        const g = new THREE.Group();
        const bag = mesh(new THREE.SphereGeometry(0.075, 8, 6), '#d6b98c', 0, -0.075, 0);
        bag.scale.set(1, 1.15, 0.9);
        g.add(bag);
        g.add(mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.04, 6), '#b8976a', 0, 0.0, 0));
        g.add(mesh(new THREE.TorusGeometry(0.025, 0.006, 4, 10), '#7c5a3a', 0, -0.005, 0));
        return g;
    },
    // Caixote da colheita (segurado com as duas mãos na frente do peito).
    crate() {
        const g = new THREE.Group();
        const w = 0.36, h = 0.2, d = 0.26;
        g.add(mesh(new THREE.BoxGeometry(w, 0.02, d), WOOD_DARK, 0, -h / 2, 0));
        [[0, -d / 2], [0, d / 2]].forEach(([x, z]) => {
            g.add(mesh(new THREE.BoxGeometry(w, 0.07, 0.016), WOOD, x, -h / 2 + 0.05, z));
            g.add(mesh(new THREE.BoxGeometry(w, 0.07, 0.016), WOOD, x, h / 2 - 0.04, z));
        });
        [[-w / 2], [w / 2]].forEach(([x]) => {
            g.add(mesh(new THREE.BoxGeometry(0.016, 0.07, d), WOOD, x, -h / 2 + 0.05, 0));
            g.add(mesh(new THREE.BoxGeometry(0.016, 0.07, d), WOOD, x, h / 2 - 0.04, 0));
        });
        [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]].forEach(([x, z]) => g.add(mesh(new THREE.BoxGeometry(0.03, h, 0.03), WOOD_DARK, x, 0, z)));
        // Monte de colheita em cima (a cor e o emoji vêm do item).
        const heap = mesh(new THREE.SphereGeometry(0.16, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), '#f97316', 0, -0.02, 0);
        heap.scale.set(1.05, 0.55, 0.75);
        heap.material = heap.material.clone();
        heap.name = 'heap';
        g.add(heap);
        const label = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
        label.scale.setScalar(0.2);
        label.position.set(0, 0.12, 0);
        label.name = 'label';
        g.add(label);
        return g;
    }
};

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
    const build = builders[id];
    if (!build) return null;
    const g = build();
    g.name = `prop:${id}`;
    g.traverse(o => { if (o.isMesh) o.userData.character = true; });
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
