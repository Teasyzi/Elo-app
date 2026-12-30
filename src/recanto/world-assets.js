// Recanto do Elo: modelos do cenário, feitos no Blender (scripts/recanto-world.mjs).
//   crops.glb, nature.glb e farm.glb → plantações, árvores, flores, pedras, construções e objetos
//   tools.glb → o que o personagem segura: regador, enxada, foice, sementes e caixote
//   furniture.glb → móveis da casa por dentro (carregado só ao entrar)
//   animals.glb → galinha, vaca e alpaca (carregado quando o primeiro animal chega)
//   plaza.glb e town.glb → Akai Ville (carregados na primeira ida à vila)
// Cada modelo é um nó com o nome original. Aqui viram "partes" (geometria + material + posição relativa),
// usadas tanto em objetos únicos (makeProp) quanto em muitos iguais de uma vez (makeInstanced).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { blenderMaterial } from './painted.js';
import { trackInstances } from './instance-cull.js';
import { starLamp } from './star-lamp.js';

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
const toLambert = (src, geometry) => {
    if (lambertCache.has(src)) return lambertCache.get(src);
    const m = (src.map && blenderMaterial(src.name, src.map, geometry.attributes)) || new THREE.MeshLambertMaterial({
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
const modelParts = (gltf, name, { keepNode = false, real = false } = {}) => {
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
        parts.push({ geometry: o.geometry, material: toLambert(o.material, o.geometry), matrix });
    });
    const result = { parts, box, real }; // real: feito no Blender em metros, com o pé no chão em y = 0
    partsCache.set(key, result);
    return result;
};

export async function loadWorldAssets() {
    const [crops, farm, nature, tools] = await Promise.all(['crops', 'farm', 'nature', 'tools'].map(loadPack));
    crops.uuid = 'crops'; farm.uuid = 'farm'; nature.uuid = 'nature'; tools.uuid = 'tools';
    const get = (pack, name) => modelParts({ crops, farm, nature, tools }[pack], name, { keepNode: true, real: true });
    return { get };
}

// Uma parte pronta para um InstancedMesh só: a compressão guarda o tamanho na matriz do nó, e aqui ele volta para os pontos.
export const bakeGeometry = part => {
    const out = new THREE.BufferGeometry();
    Object.entries(part.geometry.attributes).forEach(([name, a]) => {
        const array = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) array[i * a.itemSize + k] = a.getComponent(i, k);
        out.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize));
    });
    out.setIndex(part.geometry.index);
    return out.applyMatrix4(part.matrix);
};

// Móveis da casa: carregados na primeira vez que alguém entra.
export async function loadInteriorAssets() {
    const furniture = await loadPack('furniture');
    furniture.uuid = 'furniture';
    return { get: name => (name === 'LampStar' ? starLamp() : modelParts(furniture, name, { keepNode: true, real: true })) };
}

// Animais da fazenda (critters.js): carregados quando o primeiro chega. rigs: as juntas de cada um.
export async function loadAnimalAssets() {
    const animals = await loadPack('animals');
    animals.uuid = 'animals';
    return { get: name => modelParts(animals, name, { keepNode: true, real: true }), rigs: animals.scene.userData.rigs };
}

// Akai Ville: prédios e objetos da vila, carregados na primeira ida.
export async function loadVilaAssets() {
    const [town, plaza] = await Promise.all([loadPack('town'), loadPack('plaza')]);
    town.uuid = 'town'; plaza.uuid = 'plaza';
    const from = pack => name => modelParts(pack, name, { keepNode: true, real: true });
    return { town: from(town), plaza: from(plaza), extras: town.scene.userData }; // extras: onde encaixam os ponteiros, o sino e as pás
}
// Escala para o modelo ficar com a altura pedida, apoiado no chão (y = 0).
export const fitToHeight = (model, height) => {
    const size = model.box.max.y - model.box.min.y || 1;
    const s = height / size;
    return { scale: s, lift: model.real ? 0 : -model.box.min.y * s };
};

// Objeto único: com a altura pedida ou com `scale` (1 = tamanho de verdade dos modelos do Blender).
export const makeProp = (model, { x = 0, z = 0, height = 1, scale: fixed, rotY = 0 } = {}) => {
    const { scale, lift } = fixed ? { scale: fixed, lift: 0 } : fitToHeight(model, height);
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
            const s = it.scale ?? fitToHeight(model, it.height || 1).scale * (it.scaleMul || 1), lift = model.real ? 0 : -model.box.min.y * s;
            base.compose(pos.set(it.x, lift + (it.y || 0), it.z), quat.setFromEuler(euler.set(0, it.rotY || 0, 0)), scl.set(s * (it.long || 1), s, s));
            model.parts.forEach((p, k) => meshes[k].setMatrixAt(i, part.multiplyMatrices(base, p.matrix)));
        });
        // O Three usa a esfera do lote para descartar a fazenda quando a câmera está na vila.
        // Recalcula com todas as instâncias, antes de sobrarem só as que aparecem.
        meshes.forEach(m => {
            m.count = n;
            m.instanceMatrix.needsUpdate = true;
            m.computeBoundingSphere();
            trackInstances(m); // daqui em diante, instance-cull.js escolhe quais cópias desenhar
        });
    };
    return { group, meshes, setItems };
};
