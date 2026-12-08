// Recanto do Elo: personagem com os modelos Ultimate Modular Men/Women (Quaternius, CC0).
// Arquivos gerados por scripts/recanto-assets.mjs em public/recanto/models/.
// Mesma interface do personagem provisório (character.js):
//   loadCharacter(look) → Promise<{ group, update(dt, moving, intensity), setMood(mood), swing(), dispose() }>
//
// Cada roupa tem 4 partes (cabeça, corpo, pernas, pés) com o mesmo esqueleto, então dá para usar a
// cabeça (cabelo) de uma roupa no corpo de outra. As cores vêm do avatar, pelos nomes dos materiais.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const MODELS_URL = `${import.meta.env.BASE_URL || '/'}recanto/models/`;
const TARGET_HEIGHT = 1.55;

// Roupa do avatar → arquivo da roupa (corpo, pernas e pés).
const BODY_OUTFIT = {
    m: { tshirt: 'casual-2', sweater: 'casual-2', hoodie: 'casual-hoodie', blazer: 'suit', overall: 'farmer', dress: 'casual-2' },
    f: { tshirt: 'casual', sweater: 'casual', hoodie: 'casual', blazer: 'suit', overall: 'worker', dress: 'formal' }
};
// Cabelo do avatar → arquivo de onde vem a cabeça (conferido na vitrine do ADM).
// Homens: suit = curto repartido, casual-2/hoodie = curto, beach = espetado, adventurer = médio com barba,
// farmer = chapéu de vaqueiro, worker = capacete e bigode, punk = moicano.
// Mulheres: casual/suit = chanel, formal = ruivo preso, scifi = curto, medieval = capuz, witch = chapéu de bruxa.
const HEAD_OUTFIT = {
    m: { short: 'suit', bob: 'casual-2', long: 'adventurer', bun: 'adventurer', curly: 'casual-hoodie', afro: 'beach', dreads: 'beach', hat: 'farmer', beanie: 'worker', hijab: 'adventurer', turban: 'adventurer' },
    f: { short: 'scifi', bob: 'suit', long: 'casual', bun: 'formal', curly: 'formal', afro: 'formal', dreads: 'formal', hat: 'witch', beanie: 'worker', hijab: 'medieval', turban: 'medieval' }
};
// Barba cheia no avatar: a única cabeça masculina com barba é a do adventurer.
const headFor = (body, look) => (body === 'm' && /^beard/.test(look.facialHair || '') && !['hat', 'beanie'].includes(look.hair))
    ? 'adventurer' : (HEAD_OUTFIT[body][look.hair] || HEAD_OUTFIT[body].short);

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const loadGltf = file => {
    if (!cache.has(file)) {
        const promise = loader.loadAsync(`${MODELS_URL}${file}.glb`);
        promise.catch(() => cache.delete(file));
        cache.set(file, promise);
    }
    return cache.get(file);
};

const partOf = name => {
    if (/_Head$/i.test(name)) return 'head';
    if (/_Body$/i.test(name)) return 'body';
    if (/_(Legs|Pants)$/i.test(name)) return 'legs';
    if (/_Feet$/i.test(name)) return 'feet';
    return null;
};

// Raiz de cada parte (Group de várias primitivas ou o próprio SkinnedMesh), pelo nome do nó.
const findParts = root => {
    const parts = {};
    root.traverse(o => {
        const part = partOf(o.name);
        if (part && !parts[part] && (o.isSkinnedMesh || o.isGroup || o.isObject3D)) parts[part] = o;
    });
    return parts;
};

const skinnedIn = obj => { const list = []; obj.traverse(o => { if (o.isSkinnedMesh) list.push(o); }); return list; };

// Liga uma malha de outro arquivo ao esqueleto deste personagem (os ossos têm os mesmos nomes).
const rebind = (mesh, targetRoot) => {
    const byName = new Map();
    targetRoot.traverse(o => { if (o.isBone) byName.set(o.name, o); });
    const bones = mesh.skeleton.bones.map(b => byName.get(b.name));
    if (bones.some(b => !b)) return false;
    mesh.bind(new THREE.Skeleton(bones, mesh.skeleton.boneInverses), mesh.bindMatrix);
    return true;
};

// Material com mais triângulos numa parte, sem contar pele, olhos e cabelo: é a cor "principal" da roupa.
const mainClothMaterial = obj => {
    const count = new Map();
    skinnedIn(obj).forEach(m => {
        const name = m.material?.name || '';
        if (/^(Skin|Eye|Hair|Eyebrows)/i.test(name)) return;
        const tris = (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
        count.set(m.material, (count.get(m.material) || 0) + tris);
    });
    return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
};

const recolor = (parts, look, { keepTop = false } = {}) => {
    const hair = new THREE.Color(look.hairColor);
    const brows = hair.clone().multiplyScalar(0.7);
    Object.values(parts).forEach(part => skinnedIn(part).forEach(m => {
        const name = m.material.name || '';
        if (/^Skin_Darker/i.test(name)) m.material.color.set(look.skin).multiplyScalar(0.85);
        else if (/^Skin/i.test(name)) m.material.color.set(look.skin);
        else if (/^Hair/i.test(name)) m.material.color.copy(hair);
        else if (/^Eyebrows/i.test(name)) m.material.color.copy(brows);
        else if (/^Moustache/i.test(name)) m.material.color.set(look.facialHairColor);
    }));
    const top = !keepTop && parts.body && mainClothMaterial(parts.body);
    if (top) top.color.set(look.topColor);
    if (look.pantsCustom && parts.legs) {
        const pants = mainClothMaterial(parts.legs);
        if (pants) pants.color.set(look.pantsColor);
    }
};

// Cada personagem recebe materiais próprios (o arquivo carregado fica em cache e é compartilhado).
const ownMaterials = root => {
    const bySource = new Map();
    root.traverse(o => {
        if (!o.isMesh) return;
        const src = o.material;
        if (!bySource.has(src)) bySource.set(src, new THREE.MeshLambertMaterial({ color: src.color.clone(), name: src.name, flatShading: true }));
        o.material = bySource.get(src);
    });
    return [...bySource.values()];
};

// Todos os arquivos de roupa (os últimos de cada lista são as skins temáticas, compráveis na Fase 2).
export const RECANTO_OUTFITS = {
    m: ['farmer', 'casual-2', 'casual-hoodie', 'suit', 'worker', 'beach', 'adventurer', 'punk', 'king', 'swat', 'spacesuit'],
    f: ['casual', 'formal', 'suit', 'worker', 'adventurer', 'punk', 'medieval', 'witch', 'scifi', 'soldier']
};
export const RECANTO_THEMED_SKINS = new Set(['m-king', 'm-swat', 'm-spacesuit', 'f-scifi', 'f-soldier']);

// Modelo de uma roupa com as cores originais e altura padronizada (vitrine do ADM).
export async function loadOutfitModel(file) {
    const gltf = await loadGltf(file);
    const model = cloneSkinned(gltf.scene);
    ownMaterials(model);
    const box = new THREE.Box3().setFromObject(model);
    const height = Math.max(0.01, box.max.y - box.min.y);
    model.scale.multiplyScalar(TARGET_HEIGHT / height);
    model.position.y -= box.min.y * (TARGET_HEIGHT / height);
    const group = new THREE.Group();
    group.add(model);
    return group;
}

// look.wear (Fase 2, bloco C): cada parte pode vir de uma skin comprada ('m-king' → arquivo m-king).
const skinFile = (body, id) => (typeof id === 'string' && id.startsWith(`${body}-`) && RECANTO_THEMED_SKINS.has(id) ? id : '');

export async function loadCharacter(look) {
    const body = look.body === 'f' ? 'f' : 'm';
    const baseFile = `${body}-${BODY_OUTFIT[body][look.top] || BODY_OUTFIT[body].tshirt}`;
    const wear = look.wear || {};
    const files = {
        head: skinFile(body, wear.head) || `${body}-${headFor(body, look)}`,
        body: skinFile(body, wear.body) || baseFile,
        legs: skinFile(body, wear.legs) || baseFile,
        feet: skinFile(body, wear.feet) || baseFile
    };
    const uniq = [...new Set([baseFile, ...Object.values(files)])];
    const [gltfs, animsGltf] = await Promise.all([Promise.all(uniq.map(loadGltf)), loadGltf(`${body}-anims`)]);
    const byFile = Object.fromEntries(uniq.map((f, i) => [f, gltfs[i]]));

    const model = cloneSkinned(byFile[baseFile].scene);
    const parts = findParts(model);

    // Troca cada parte pela do arquivo escolhido (cabelo do avatar ou skin), no mesmo esqueleto.
    for (const part of ['head', 'body', 'legs', 'feet']) {
        if (files[part] === baseFile || !parts[part]) continue;
        const source = findParts(cloneSkinned(byFile[files[part]].scene))[part];
        if (source && skinnedIn(source).every(m => rebind(m, model))) {
            const parent = parts[part].parent;
            parent.remove(parts[part]);
            parent.add(source);
            parts[part] = source;
        }
    }

    const materials = ownMaterials(model);
    // Peças de skin ficam com as cores originais; só pele e cabelo seguem o avatar.
    recolor(parts, { ...look, pantsCustom: look.pantsCustom && files.legs === baseFile }, { keepTop: files.body !== baseFile });
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.userData.character = true; } });

    // Altura padronizada (o modelo vem em outra escala).
    const box = new THREE.Box3().setFromObject(model);
    const height = Math.max(0.01, box.max.y - box.min.y);
    model.scale.multiplyScalar(TARGET_HEIGHT / height);
    model.position.y -= box.min.y * (TARGET_HEIGHT / height);

    const group = new THREE.Group();
    group.add(model);

    // Animações.
    const mixer = new THREE.AnimationMixer(model);
    const clip = name => animsGltf.animations.find(a => a.name === name);
    const actions = {};
    ['Idle', 'Walk', 'Run', 'Interact', 'Wave'].forEach(name => { const c = clip(name); if (c) actions[name] = mixer.clipAction(c); });
    if (actions.Interact) { actions.Interact.setLoop(THREE.LoopOnce, 1); actions.Interact.clampWhenFinished = false; }
    if (actions.Wave) { actions.Wave.setLoop(THREE.LoopOnce, 1); }
    let base = actions.Idle;
    base?.play();
    let oneShot = null;
    const fadeTo = next => {
        if (!next || next === base) return;
        next.reset().setEffectiveWeight(1).fadeIn(0.18).play();
        base?.fadeOut(0.18);
        base = next;
    };
    const playOnce = action => {
        if (!action) return;
        oneShot = action;
        action.reset().setEffectiveTimeScale(1.4).fadeIn(0.1).play();
        base?.fadeOut(0.1);
    };
    mixer.addEventListener('finished', e => {
        if (e.action !== oneShot) return;
        oneShot.fadeOut(0.15);
        oneShot = null;
        base?.reset().fadeIn(0.15).play();
    });

    const update = (dt, moving, intensity = 1) => {
        if (!oneShot) fadeTo(moving ? (intensity > 0.6 ? actions.Run : actions.Walk) || actions.Walk : actions.Idle);
        mixer.update(dt);
    };

    return {
        group,
        update,
        setMood: mood => { if (mood === 'wave') playOnce(actions.Wave); },
        swing: () => playOnce(actions.Interact),
        dispose: () => { mixer.stopAllAction(); mixer.uncacheRoot(model); materials.forEach(m => m.dispose()); }
    };
}
