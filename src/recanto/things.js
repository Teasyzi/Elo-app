// Recanto do Elo · objetos do mapa pelo nome, no tamanho de verdade (farm.glb, nature.glb e tools.glb, feitos no Blender).
// thing() e things() devolvem o grupo na hora e põem o modelo quando o pacote chega: quem monta o cenário não espera nada.
// Geometria e material são divididos por todas as cópias (userData.shared): use clearGroup() para desmontar um grupo.

import * as THREE from 'three';
import { makeInstanced, makeProp } from './world-assets.js';

let world = null;
const waiting = [];
const flags = { cast: false, receive: false };
const whenReady = fill => { if (world) fill(); else waiting.push(fill); };
const find = name => world.get('farm', name) || world.get('nature', name) || world.get('tools', name);
const mark = mesh => { mesh.userData.shared = mesh.userData.thing = true; mesh.castShadow = flags.cast; mesh.receiveShadow = flags.receive; };

// O jogo entrega os pacotes aqui: o que estava esperando aparece.
export const setThings = assets => { world = assets; waiting.splice(0).forEach(fill => fill()); };
// Sombra conforme a qualidade: vale para os que já existem (applyShadowFlags, no game.js) e para os próximos.
export const setThingShadows = (cast, receive) => Object.assign(flags, { cast, receive });

// Um objeto. Entra em `group`, se veio; senão, quem chamou adiciona.
// seeThrough: a câmera passa por ele (portões e enfeites altos e vazados).
export const thing = (name, { x = 0, y = 0, z = 0, rotY = 0, scale = 1, group, seeThrough = false } = {}) => {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotY; g.scale.setScalar(scale);
    whenReady(() => {
        const model = find(name);
        if (!model) return;
        const prop = makeProp(model, { scale: 1 });
        prop.traverse(o => { if (o.isMesh) { mark(o); o.userData.seeThrough = seeThrough; } });
        g.add(prop);
    });
    group?.add(g);
    return g;
};

// Vários iguais de uma vez, pelo nome ou pelo modelo de outro pacote: [{ x, y, z, rotY, scale, long }]. long: estica no comprimento (cerca, corda).
export const things = (name, items, group) => {
    const g = new THREE.Group();
    whenReady(() => {
        const model = items.length && (typeof name === 'string' ? find(name) : name);
        if (!model) return;
        const inst = makeInstanced(model, items.length);
        inst.setItems(items.map(it => ({ scale: 1, ...it })));
        inst.meshes.forEach(mark);
        g.add(inst.group);
    });
    group?.add(g);
    return g;
};

// Cerca reta entre dois pontos: postes a cada 1,2 m, mais ou menos, e ripas esticadas entre eles.
// `posts` e `rails` juntam várias cercas antes de uma chamada só de things().
export const fenceLine = (posts, rails, x0, z0, x1, z1) => {
    const long = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(long / 1.2)), rotY = -Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i <= n; i++) {
        const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
        if (!posts.some(p => Math.hypot(p.x - x, p.z - z) < 0.12)) posts.push({ x, z, rotY: (posts.length * 1.7) % 0.3 - 0.15 });
        if (i < n) rails.push({ x, z, rotY, long: long / n });
    }
};
// Estacas com corda: marcam o terreno ou o canteiro ainda vazio.
export const ropeOff = (posts, ropes, x0, x1, z0, z1) => [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]].forEach(([ax, az, bx, bz]) => {
    const long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long / 2.6)), rotY = -Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < n; i++) {
        const at = { x: ax + (bx - ax) * i / n, z: az + (bz - az) * i / n };
        posts.push(at); ropes.push({ ...at, rotY, long: long / n });
    }
});

// Letras pintadas na madeira: só o texto, com o resto transparente, para ir por cima da tábua do modelo.
export const paintedText = (w, h, pixels, draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * pixels); canvas.height = Math.round(h * pixels);
    const g = canvas.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    draw(g, canvas.width, canvas.height);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    mesh.userData.glass = true; // não projeta sombra nem empurra a câmera
    return mesh;
};
// Encolhe a letra até a linha caber.
export const fitLine = (g, text, size, room, weight = 800, family = "'Inter', system-ui, sans-serif") => { do g.font = `${weight} ${size}px ${family}`; while (g.measureText(text).width > room && --size > 12); };

// Placa com título e uma linha embaixo, de frente para a câmera padrão (que olha de +z).
export const addSign = (group, x, z, lines, color = '#7c2d12') => {
    thing('Sign', { x, z, group });
    const text = paintedText(1.22, 0.62, 260, (g, w, h) => lines.forEach((t, i) => {
        fitLine(g, t, i ? 37 : 46, w * 0.94, i ? 700 : 900);
        g.fillStyle = i ? '#4a3524' : color;
        g.fillText(t, w / 2, h * (lines.length === 1 ? 0.5 : i ? 0.72 : 0.3));
    }));
    text.position.set(x, 1.05, z + 0.068);
    group.add(text);
};

export const clearGroup = group => {
    group.traverse(o => {
        if (o.isInstancedMesh) o.dispose();
        if (o.userData.shared) return;
        if (o.isSprite) o.material.dispose();
        else if (o.isMesh) { o.geometry.dispose(); if (!Array.isArray(o.material)) o.material.map?.dispose(); }
    });
    group.clear();
};
