// Recanto do Elo: modelos do cenário (Quaternius, CC0), gerados por scripts/recanto-world-assets.mjs.
//   crops.glb  → culturas (estágios 1–4, produto "Crop")
//   farm.glb   → poço, celeiro, silo, moinho…
//   nature.glb → árvores, arbustos, flores, pedras
//   interior.glb → móveis, portas e janelas da casa por dentro (carregado só ao entrar)
//   vila.glb     → Akai Ville (scripts/recanto-vila.mjs, carregado na primeira ida à vila)
// Cada modelo é um nó com o nome original. Aqui viram "partes" (geometria + material + posição relativa),
// usadas tanto em objetos únicos (makeProp) quanto em muitos iguais de uma vez (makeInstanced).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const MODELS_URL = `${import.meta.env.BASE_URL || '/'}recanto/models/`;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const packs = new Map();
const lambertCache = new Map();

const loadPack = name => {
    if (!packs.has(name)) {
        const p = loader.loadAsync(`${MODELS_URL}${name}.glb`);
        p.catch(() => packs.delete(name));
        packs.set(name, p);
    }
    return packs.get(name);
};

// Material Lambert (mais leve) com a cor e a textura do original. Folhas com recorte continuam recortadas.
const toLambert = src => {
    if (lambertCache.has(src)) return lambertCache.get(src);
    const m = new THREE.MeshLambertMaterial({
        color: src.color?.clone() || new THREE.Color('#ffffff'),
        map: src.map || null,
        alphaTest: src.alphaTest || (src.transparent || src.map?.format === THREE.RGBAFormat ? 0.5 : 0),
        side: src.side,
        name: src.name
    });
    lambertCache.set(src, m);
    return m;
};

// Partes de um modelo: [{ geometry, material, matrix }] relativas à raiz do modelo + caixa envolvente.
const partsCache = new Map();
const modelParts = (gltf, name, { keepNode = false } = {}) => {
    const key = `${gltf.uuid || ''}:${name}:${keepNode ? 1 : 0}`;
    if (partsCache.has(key)) return partsCache.get(key);
    const root = gltf.scene.getObjectByName(name);
    if (!root) return null;
    gltf.scene.updateMatrixWorld(true);
    // keepNode: mantém a escala do próprio nó (a compressão guarda nele o tamanho real), para medir em metros.
    const inv = new THREE.Matrix4().copy(keepNode ? root.parent.matrixWorld : root.matrixWorld).invert();
    const parts = [];
    const box = new THREE.Box3();
    root.traverse(o => {
        if (!o.isMesh) return;
        const matrix = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        o.geometry.computeBoundingBox();
        box.union(o.geometry.boundingBox.clone().applyMatrix4(matrix));
        parts.push({ geometry: o.geometry, material: toLambert(o.material), matrix });
    });
    const result = { parts, box };
    partsCache.set(key, result);
    return result;
};

export async function loadWorldAssets() {
    const [crops, farm, nature] = await Promise.all([loadPack('crops'), loadPack('farm'), loadPack('nature')]);
    crops.uuid = 'crops'; farm.uuid = 'farm'; nature.uuid = 'nature';
    const get = (pack, name) => modelParts({ crops, farm, nature }[pack], name);
    return { get };
}

// Móveis da casa: carregados na primeira vez que alguém entra.
export async function loadInteriorAssets() {
    const interior = await loadPack('interior');
    interior.uuid = 'interior';
    return { get: name => modelParts(interior, name, { keepNode: true }) };
}

// Akai Ville (bloco E3): prédios e objetos da vila, carregados na primeira ida.
export async function loadVilaAssets() {
    const vila = await loadPack('vila');
    vila.uuid = 'vila';
    return { get: name => modelParts(vila, name, { keepNode: true }) };
}
// Escala para o modelo ficar com a altura pedida, apoiado no chão (y = 0).
export const fitToHeight = (model, height) => {
    const size = model.box.max.y - model.box.min.y || 1;
    const s = height / size;
    return { scale: s, lift: -model.box.min.y * s };
};

// Objeto único (casa, poço, moinho…).
export const makeProp = (model, { x = 0, z = 0, height = 1, rotY = 0 } = {}) => {
    const { scale, lift } = fitToHeight(model, height);
    const group = new THREE.Group();
    model.parts.forEach(p => {
        const mesh = new THREE.Mesh(p.geometry, p.material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.copy(p.matrix);
        group.add(mesh);
    });
    group.position.set(x, lift, z);
    group.scale.setScalar(scale);
    group.rotation.y = rotY;
    return group;
};

// Muitos iguais de uma vez (árvores, flores, plantas): um InstancedMesh por parte do modelo.
// `items`: [{ x, z, height, rotY }]. Devolve { group, setItems(items) } para atualizar depois.
export const makeInstanced = (model, capacity) => {
    const group = new THREE.Group();
    const meshes = model.parts.map(p => {
        const mesh = new THREE.InstancedMesh(p.geometry, p.material, capacity);
        mesh.count = 0;
        mesh.frustumCulled = false;
        group.add(mesh);
        return mesh;
    });
    const base = new THREE.Matrix4(), part = new THREE.Matrix4();
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), euler = new THREE.Euler();
    const setItems = items => {
        const n = Math.min(capacity, items.length);
        items.slice(0, n).forEach((it, i) => {
            // `scale` fixa a escala (ex.: os estágios de uma planta crescem na mesma escala);
            // senão, a altura pedida define a escala.
            const s = it.scale ?? fitToHeight(model, it.height || 1).scale * (it.scaleMul || 1);
            base.compose(pos.set(it.x, -model.box.min.y * s + (it.y || 0), it.z), quat.setFromEuler(euler.set(0, it.rotY || 0, 0)), scl.set(s, s, s));
            model.parts.forEach((p, k) => meshes[k].setMatrixAt(i, part.multiplyMatrices(base, p.matrix)));
        });
        meshes.forEach(m => { m.count = n; m.instanceMatrix.needsUpdate = true; });
    };
    return { group, meshes, setItems };
};
