// O segredo do Recanto: ferramentas para montar a árvore, o Nó, a sala e as surpresas por código.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const color = hex => new THREE.Color(hex);
export const mix = (a, b, k) => a + (b - a) * k;
export const clamp = k => Math.min(1, Math.max(0, k));
export const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// Sorteio com semente: a árvore é igual em todos os aparelhos.
export const dice = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export const tube = (points, radius, segments, sides = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), segments, radius, sides, closed);
export const mesh = (geometry, material, { at = null, turn = null, size = null } = {}) => {
    const m = new THREE.Mesh(geometry, material);
    if (at) m.position.set(...at);
    if (turn) m.rotation.set(...turn);
    if (size) m.scale.set(...size);
    return m;
};

// Junta tudo o que não se mexe: uma chamada de desenho por material, em vez de uma por peça.
export function melt(group, { cast = true, receive = true } = {}) {
    group.updateMatrixWorld(true);
    const back = group.matrixWorld.clone().invert(), lots = new Map(), old = [];
    group.traverse(o => {
        if (!o.isMesh || o.isInstancedMesh) return;
        old.push(o);
        const geometry = o.geometry.clone(), { material } = o;
        if (!material.map) geometry.deleteAttribute('uv');
        if (!material.vertexColors) geometry.deleteAttribute('color');
        geometry.applyMatrix4(back.clone().multiply(o.matrixWorld));
        if (!lots.has(material)) lots.set(material, []);
        lots.get(material).push(geometry);
    });
    old.forEach(o => { o.removeFromParent(); o.geometry.dispose(); });
    lots.forEach((list, material) => {
        const same = list.every(g => g.index) ? list : list.map(g => (g.index ? g.toNonIndexed() : g));
        const whole = new THREE.Mesh(mergeGeometries(same), material);
        whole.castShadow = cast; whole.receiveShadow = receive;
        group.add(whole);
        list.forEach(g => g.dispose());
    });
    return group;
}

export const paint = (width, height, draw) => {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
    return texture;
};
let haloMap = null;
const halo = () => (haloMap ||= paint(128, 128, g => {
    const light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 1], [0.18, 0.8], [0.45, 0.22], [1, 0]].forEach(([k, a]) => light.addColorStop(k, `rgba(255,255,255,${a})`));
    g.fillStyle = light; g.fillRect(0, 0, 128, 128);
}));
export const glow = (size = 1, tint = '#ffd36b', opacity = 1) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: tint, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.setScalar(size);
    return sprite;
};
// Superfície redonda: at(u, v) devolve [ponto, cor].
export const surface = (around, up, at) => {
    const points = [], colors = [], faces = [];
    for (let j = 0; j <= up; j++) for (let i = 0; i <= around; i++) {
        const [p, c] = at(i / around, j / up);
        points.push(p.x, p.y, p.z); colors.push(c.r, c.g, c.b);
        if (j < up && i < around) { const k = j * (around + 1) + i; faces.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(faces); geometry.computeVertexNormals();
    return geometry;
};
