// Recanto do Elo: carrega o personagem e cuida das animações dele.
//   loadCharacter(look) → Promise<{ group, update(dt, moving, intensity), setMood(mood), swing(), dispose() }>
// (mesma interface do personagem provisório, character.js)
//
// O personagem do Elo usa as skins sob demanda. O modular antigo é reserva
// se o modelo base falhar. A prévia exige o visual escolhido por inteiro.

import { skinBytes } from './skin-download.js';
import * as THREE from 'three';
import { createPartnerArms } from './partner-pose.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { fillCrate, makeProp } from './props.js';
import { ROD_PROPS, rodTop } from './fishing-line.js';
import { addFace } from './face.js';
import { bakeHoe } from './hoe-anim.js';
import { ELO_GRIP, ELO_PROP_SCALE, buildEloCharacter, setEloDaylight } from './character-elo.js';

const MODELS_URL = `${import.meta.env.BASE_URL || '/'}recanto/models/`;
const TARGET_HEIGHT = 1.55;
// Deitar: espera sentar (wait), tomba para trás (time) e, no meio do caminho (flat), estica as pernas. Ao levantar, volta (up).
// turn: quase reto, com a cabeça no travesseiro e os pés no colchão; hip: altura do quadril em pé; thigh: do assento ao quadril de quem está sentado; back: do quadril às costas (m).
const LIE = { wait: 0.55, time: 0.75, up: 0.45, flat: 0.4, turn: 1.43, hip: 0.6, thigh: 0.072, back: 0.13 };

// Ossos da parte de cima do corpo (nomes como o three.js deixa: "UpperArm.L" → "UpperArmL").
const UPPER_BONES = /^(Torso|Chest|Neck|Head|Shoulder|UpperArm|LowerArm|Wrist|Index|Middle|Ring|Pinky|Thumb)/;
// Animações da UAL: neste esqueleto as pernas são presas no "Body", não no quadril. A conversão desce só o
// quadril, e as pernas ficavam na altura de quem está em pé (ao sentar, plantar, colher, cair do pulo…). Aqui a
// descida passa para o "Body" (e para os pés, que são presos na raiz), e o corpo inteiro abaixa junto.
const THIGH_RADIUS = 0.08; // do osso da coxa até a parte de baixo dela, já na escala do jogo
const fixedClips = new WeakMap(); // o mesmo arquivo serve a vários personagens
const legsFollowHips = (clip, rest) => {
    if (fixedClips.has(clip)) return fixedClips.get(clip);
    const track = name => clip.tracks.find(t => t.name === `${name}.position`);
    const hips = track('Hips');
    if (!hips) return clip;
    const sample = (t, time) => [...t.createInterpolant().evaluate(time)];
    const moved = t => {
        const times = [...new Set([...t.times, ...hips.times])].sort((a, b) => a - b);
        const values = times.flatMap(time => {
            const v = sample(t, time), h = sample(hips, time);
            return [v[0] + h[0] - rest.x, v[1] + h[1] - rest.y, v[2] + h[2] - rest.z];
        });
        return new THREE.VectorKeyframeTrack(t.name, times, values);
    };
    const follow = ['Body', 'FootL', 'FootR'].map(track);
    if (follow.some(t => !t)) return clip;
    const tracks = clip.tracks.map(t => (t === hips ? new THREE.VectorKeyframeTrack(t.name, [0], rest.toArray()) : follow.includes(t) ? moved(t) : t));
    const out = new THREE.AnimationClip(clip.name, clip.duration, tracks);
    fixedClips.set(clip, out);
    return out;
};
// Pegada de cada objeto na mão direita: rotação (Euler, eixos da T-pose) e ponto da pegada (metros, a partir do punho).
const PROP_GRIP = {
    default: { rot: [0, 0, 0], at: [-0.075, -0.02, 0] },
    // Calculadas no quadro-chave de cada animação (regar despejando, golpe da enxada, foice na planta, semear).
    can: { rot: [2.173, -1.216, 0.43], at: [-0.075, -0.02, 0] },
    hoe: { rot: [-2.521, -0.314, 1.463], at: [-0.075, -0.02, 0] },
    sickle: { rot: [-0.037, 0.169, -1.761], at: [-0.075, -0.02, 0] },
    seeds: { rot: [-0.8, -0.043, -1.599], at: [-0.075, -0.02, 0] }
};
// Andar e correr: animação de cada um e a velocidade (m/s) em que o pé não escorrega com velocidade 1.
export const LOCO = { idle: 'Idle', walk: 'Walk', run: 'Run', walkRef: 1.15, runRef: 3.0 };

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
// Animação da enxada (feita pelo jogo, hoe-anim.js): uma por corpo, com as pernas da "Chop".
const hoeBaked = new Map();
const cache = new Map();
const loadGltf = file => {
    if (!cache.has(file)) {
        const url = `${MODELS_URL}${file}.glb`;
        const promise = file.startsWith('elo/skin-')
            ? skinBytes(file.slice(4) + '.glb', url).then(bytes => loader.parseAsync(bytes, ''))
            : loader.loadAsync(url);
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
        else if (/^Moustache/i.test(name)) m.material.color.set(look.facialHairColor || look.hairColor);
    }));
    const top = !keepTop && parts.body && mainClothMaterial(parts.body);
    if (top) top.color.set(look.topColor);
    if (look.pantsCustom && parts.legs) {
        const pants = mainClothMaterial(parts.legs);
        if (pants) pants.color.set(look.pantsColor);
    }
};

// Os modelos vêm com normais facetadas (cada triângulo com a sua): braços, rosto e cabelo pareciam "quadrados".
// Aqui cada vértice passa a usar a média das normais das faces que encostam nele, menos nas quinas vivas
// (ângulo maior que CREASE), que continuam marcadas (gola, sapato, aba do chapéu). Feito uma vez por malha
// carregada (a geometria é compartilhada entre os clones).
const CREASE = Math.cos(THREE.MathUtils.degToRad(65));
const smoothNormals = geometry => {
    if (geometry.userData.smoothed) return;
    geometry.userData.smoothed = true;
    const pos = geometry.attributes.position, nor = geometry.attributes.normal;
    if (!pos || !nor) return;
    const count = pos.count;
    const src = new Float32Array(count * 3);
    const groups = new Map();
    const key = new Array(count);
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
        v.fromBufferAttribute(nor, i).normalize();
        src[i * 3] = v.x; src[i * 3 + 1] = v.y; src[i * 3 + 2] = v.z;
        const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
        key[i] = k;
        const list = groups.get(k);
        if (list) list.push(i); else groups.set(k, [i]);
    }
    const out = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const ax = src[i * 3], ay = src[i * 3 + 1], az = src[i * 3 + 2];
        let x = 0, y = 0, z = 0;
        for (const j of groups.get(key[i])) {
            const bx = src[j * 3], by = src[j * 3 + 1], bz = src[j * 3 + 2];
            if (ax * bx + ay * by + az * bz >= CREASE) { x += bx; y += by; z += bz; }
        }
        const len = Math.hypot(x, y, z) || 1;
        out[i * 3] = x / len; out[i * 3 + 1] = y / len; out[i * 3 + 2] = z / len;
    }
    geometry.setAttribute('normal', new THREE.BufferAttribute(out, 3));
};

// Luz própria do personagem: um mapa de ambiente suave (sala clara, gerado pelo jogo) dá volume de todos os
// lados, então o rosto e os braços não ficam chapados quando o sol está atrás. Só os personagens usam;
// o mundo continua em Lambert. O jogo passa a textura (a cada renderer novo) e a força (dia/noite).
const lit = new Set();
const charLight = { envMap: null, intensity: 0.2 };
export const setCharacterLight = ({ envMap = charLight.envMap, intensity = charLight.intensity } = {}) => {
    const newMap = envMap !== charLight.envMap;
    if (!newMap && Math.abs(intensity - charLight.intensity) < 0.003) return;
    charLight.envMap = envMap;
    charLight.intensity = intensity;
    setEloDaylight(THREE.MathUtils.clamp(0.3 + (intensity - 0.08) * 5.9, 0.3, 1)); // noite … dia
    lit.forEach(m => {
        m.envMap = envMap;
        m.envMapIntensity = intensity * m.userData.envBoost;
        if (newMap) m.needsUpdate = true;
    });
};
// Acabamento por material, pelo nome: metal reflete mais o ambiente, olho e visor brilham, roupa é fosca.
const surfaceOf = name => {
    if (/^(Gold|Earrings)/i.test(name)) return { roughness: 0.35, metalness: 0.85, envBoost: 3 };
    if (/^Metal/i.test(name)) return { roughness: 0.4, metalness: 0.7, envBoost: 3 };
    if (/^Visor/i.test(name)) return { roughness: 0.15, metalness: 0.2, envBoost: 2 };
    if (/^Eye$/i.test(name)) return { roughness: 0.25, metalness: 0, envBoost: 1.5 };
    if (/^(Hair|Eyebrows|Moustache)/i.test(name)) return { roughness: 0.55, metalness: 0, envBoost: 1 };
    if (/^Skin/i.test(name)) return { roughness: 0.62, metalness: 0, envBoost: 1 };
    return { roughness: 0.85, metalness: 0, envBoost: 1 };
};

let clothingMotionEnabled = false;
export const setClothingMotionEnabled = enabled => { clothingMotionEnabled = !!enabled; };
const isClothSurface = name => !!name && !/^(Skin|Eye|Hair|Eyebrows|Moustache|Gold|Metal|Visor|Earrings|Glass|Lens)/i.test(name);
const addClothMotion = material => {
    const state = { time: 0, motion: 0, shader: null };
    material.onBeforeCompile = shader => {
        shader.uniforms.eloClothTime = { value: state.time };
        shader.uniforms.eloClothMotion = { value: state.motion };
        shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            '#include <common>\nuniform float eloClothTime;\nuniform float eloClothMotion;'
        ).replace(
            '#include <skinning_vertex>',
            `#include <skinning_vertex>
            float eloHem = clamp((0.42 - transformed.y) * 1.7, 0.0, 1.0);
            float eloFlutter = sin(eloClothTime * 5.0 + position.x * 8.0 + position.y * 3.0 + position.z * 5.0);
            float eloFold = cos(eloClothTime * 3.8 + position.z * 7.0 + position.y * 4.0);
            transformed.x += eloFlutter * eloClothMotion * 0.008;
            transformed.z += eloFold * eloClothMotion * (0.004 + eloHem * 0.012);`
        );
        state.shader = shader;
    };
    material.customProgramCacheKey = () => 'elo-recanto-cloth-motion-v1';
    material.needsUpdate = true;
    return state;
};

// Cada personagem recebe materiais próprios (o arquivo carregado fica em cache e é compartilhado).
// `lighted`: material com a luz própria (no jogo); sem ela (vitrine do ADM, outro renderer), Lambert liso.
const ownMaterials = (root, { lighted = false } = {}) => {
    const bySource = new Map();
    root.traverse(o => {
        if (!o.isMesh) return;
        smoothNormals(o.geometry);
        const src = o.material;
        if (!bySource.has(src)) {
            let mat;
            if (lighted) {
                const { envBoost, ...surface } = surfaceOf(src.name);
                mat = new THREE.MeshStandardMaterial({ color: src.color.clone(), name: src.name, ...surface, envMap: charLight.envMap, envMapIntensity: charLight.intensity * envBoost });
                mat.userData.envBoost = envBoost;
                lit.add(mat);
            } else mat = new THREE.MeshLambertMaterial({ color: src.color.clone(), name: src.name });
            bySource.set(src, mat);
        }
        o.material = bySource.get(src);
    });
    return [...bySource.values()];
};

export async function loadCharacter(look, { strict = false } = {}) {
    try { return controlCharacter(await buildEloCharacter(look, loadGltf, strict)); } catch (error) {
        if (strict) throw error;
        console.warn('Recanto: boneco do Elo indisponível, usando o modelo antigo', error);
        return controlCharacter(await buildModular(look));
    }
}

// Modelo modular antigo, só para quando o boneco do Elo não carrega: sem skins, devolve o mesmo que buildEloCharacter.
async function buildModular(look) {
    const body = look.body === 'f' ? 'f' : 'm';
    const baseFile = `${body}-${BODY_OUTFIT[body][look.top] || BODY_OUTFIT[body].tshirt}`;
    const files = {
        head: `${body}-${headFor(body, look)}`,
        body: baseFile,
        legs: baseFile,
        feet: baseFile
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

    const materials = ownMaterials(model, { lighted: true });
    const clothStates = [];
    model.traverse(o => {
        if (!o.isSkinnedMesh) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        list.forEach(material => {
            if (material && isClothSurface(material.name) && !material.userData.eloClothMotion) {
                material.userData.eloClothMotion = addClothMotion(material);
                clothStates.push(material.userData.eloClothMotion);
            }
        });
    });
    // Peças de skin ficam com as cores originais; só pele e cabelo seguem o avatar.
    recolor(parts, { ...look, pantsCustom: look.pantsCustom && files.legs === baseFile }, { keepTop: files.body !== baseFile });
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; o.userData.character = true; } });

    // Altura padronizada (o modelo vem em outra escala).
    const box = new THREE.Box3().setFromObject(model);
    const height = Math.max(0.01, box.max.y - box.min.y);
    model.scale.multiplyScalar(TARGET_HEIGHT / height);
    model.position.y -= box.min.y * (TARGET_HEIGHT / height);

    const bones = new Map();
    model.traverse(o => { if (o.isBone) bones.set(o.name, o); });
    model.userData.restPose = new Map([...bones].map(([n, b]) => [n, { p: b.position.clone(), q: b.quaternion.clone() }]));
    const skinned = skinnedIn(model).find(m => m.skeleton.bones.some(b => b.name === 'WristR'));
    // Rosto desenhado (olhos, sobrancelhas, boca e bochechas), preso ao osso da cabeça.
    let face = null;
    try {
        const faceMat = new THREE.MeshStandardMaterial({ name: 'Face', roughness: 0.55, metalness: 0, envMap: charLight.envMap, envMapIntensity: charLight.intensity });
        faceMat.userData.envBoost = 1;
        face = addFace(model, parts.head, look, bones, faceMat);
        if (face) { lit.add(faceMat); materials.push(faceMat); } else faceMat.dispose();
    } catch (error) { console.warn('Recanto: rosto indisponível', error); }

    const restHips = bones.get('Hips')?.position.clone();
    let clothTime = -1;
    return {
        elo: false, body, model, bones, face, skeleton: skinned?.skeleton,
        clips: new Map(animsGltf.animations.map(c => [c.name, c])),
        // As animações da UAL (<corpo>-anims-ual.glb) chegam depois, em segundo plano; até lá vale o "Interact".
        moreClips: loadGltf(`${body}-anims-ual`).then(g => g.animations.map(c => (restHips ? legsFollowHips(c, restHips) : c))),
        grips: new Map(), // pegadas calculadas (enxada)
        sitPose: null,
        setMotion: (time, amount) => {
            if (time === clothTime) return;
            clothTime = time;
            clothStates.forEach(({ shader }) => { if (shader) { shader.uniforms.eloClothTime.value = time; shader.uniforms.eloClothMotion.value = amount; } });
        },
        dispose: () => { face?.dispose(); materials.forEach(m => { lit.delete(m); m.dispose(); }); }
    };
}

// Controla um personagem já montado (modular ou do Elo): animações, objetos na mão, sentar, carregar e rosto.
function controlCharacter(rig) {
    const { body, model, bones, clips, grips, face } = rig;
    const group = new THREE.Group();
    const tilt = new THREE.Group(); // deitar inclina só o corpo; quem posiciona o grupo não muda nada
    tilt.add(model);
    group.add(tilt);

    // ---------- Animações (Bloco E1) ----------
    // Camadas: base (parado, andar, correr, no ar, sentado), uma ação por vez por cima (regar, plantar…)
    // e "carregar", que troca só a parte de cima do corpo (as pernas continuam andando/correndo).
    const mixer = new THREE.AnimationMixer(model);
    rig.moreClips?.then(list => {
        list.forEach(c => { if (!clips.has(c.name)) clips.set(c.name, c); });
        // A enxada feita antes das animações extras usou as pernas do "Idle": refaz com as da "Chop".
        if (hoeFrom === 'Idle') { const old = actions.get('Hoe'); if (old) { old.stop(); mixer.uncacheAction(old.getClip()); } actions.delete('Hoe'); clips.delete('Hoe'); hoeFrom = ''; }
    })
        .catch(error => console.warn('Recanto: animações extras indisponíveis', error));
    const actions = new Map();
    const boneOf = track => track.name.slice(0, track.name.lastIndexOf('.'));
    // Cópia da animação só com a parte de cima (ou de baixo) do corpo.
    const part = (name, upper) => {
        const key = `${name}${upper ? '~upper' : '~legs'}`;
        if (!clips.has(key) && clips.has(name)) {
            const src = clips.get(name);
            clips.set(key, new THREE.AnimationClip(key, src.duration, src.tracks.filter(t => UPPER_BONES.test(boneOf(t)) === upper)));
        }
        return key;
    };
    const action = name => {
        if (actions.has(name)) return actions.get(name);
        const clip = clips.get(name);
        if (!clip) return null;
        const a = mixer.clipAction(clip);
        actions.set(name, a);
        return a;
    };
    const has = name => clips.has(name);
    let hoeFrom = '';
    const ensureHoe = () => {
        if (clips.has('Hoe')) return;
        const legsName = clips.has('Chop') ? 'Chop' : 'Idle';
        let baked = legsName === 'Chop' ? hoeBaked.get(body) : null;
        if (!baked) {
            try { baked = bakeHoe(model, bones, clips.get(legsName)); } catch (error) { console.warn('Recanto: enxada indisponível', error); }
            if (baked && legsName === 'Chop') hoeBaked.set(body, baked);
        }
        if (!baked) return;
        clips.set('Hoe', baked.clip);
        grips.set('hoe', baked.grip);
        hoeFrom = legsName;
    };

    const st = { base: null, baseName: '', shot: null, shotLeft: 0, shotKeep: false, carry: null, carryAct: null, carryName: '', rod: null, sit: false, lie: false, lieT: 0, flat: 0, asleep: false, air: false, idle: 0, prop: null, left: null };
    const FADE = 0.2;
    const fadeBase = (name, timeScale = 1, fade = FADE) => {
        const next = action(name);
        if (!next) return;
        next.setEffectiveTimeScale(timeScale);
        if (next === st.base) return;
        next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1).fadeIn(fade).play();
        st.base?.fadeOut(fade);
        st.base = next;
        st.baseName = name;
    };
    action('Idle')?.play();
    st.base = action('Idle');
    st.baseName = 'Idle';

    // ---------- Objetos na mão ----------
    // O objeto é montado nos eixos do mundo da pose de ligação (T-pose) e levado para o espaço do punho
    // direito. A pegada de cada objeto (PROP_GRIP) foi acertada olhando as animações da UAL.
    const frameOf = name => {
        const bone = bones.get(name);
        if (!bone || !rig.skeleton) return null;
        const i = rig.skeleton.bones.findIndex(b => b.name === name);
        // A matriz de ligação tem a escala da compressão (quantização) da malha: decompõe para ter só a rotação.
        const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
        rig.skeleton.boneInverses[i].clone().invert().decompose(p, q, s);
        q.invert();
        model.updateMatrixWorld(true);
        const boneScale = bone.getWorldScale(new THREE.Vector3()).x;
        return { bone, q, boneScale };
    };
    const handFrame = frameOf('WristR'), leftFrame = frameOf('WristL');
    // Um objeto por mão: 'prop' é a direita e 'left' a esquerda (a tenaz do ferreiro).
    const holdIn = (hand, id) => {
        const frame = hand === 'left' ? leftFrame : handFrame, was = st[hand];
        if (was?.userData.id === id) return;
        if (was) { was.parent?.remove(was); st[hand] = null; }
        if (!id || !frame) return;
        const prop = makeProp(id);
        if (!prop) return;
        prop.userData.id = id;
        const custom = grips.get(id);
        if (custom) {
            prop.quaternion.copy(custom.q);
            prop.position.copy(custom.p);
        } else {
            const grip = PROP_GRIP[id] || PROP_GRIP.default;
            const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(...grip.rot));
            prop.quaternion.copy(frame.q).multiply(turn);
            // Posição da pegada: medida em metros nos eixos da T-pose, levada para o espaço do punho.
            prop.position.fromArray(rig.elo ? ELO_GRIP : grip.at).applyQuaternion(frame.q).multiplyScalar(1 / frame.boneScale);
        }
        prop.scale.setScalar((rig.elo ? ELO_PROP_SCALE : 1) / frame.boneScale); // o objeto é medido em metros
        frame.bone.add(prop);
        st[hand] = prop;
    };
    const holdProp = (id, left = null) => { holdIn('prop', id); holdIn('left', left); };
    // Vara de pesca: depois da animação, levanta o braço (swing) e aponta a vara (pitch), em graus, para a frente da pessoa.
    const side = new THREE.Vector3(), turnQ = new THREE.Quaternion(), boneQ = new THREE.Quaternion();
    const heldRod = () => (ROD_PROPS.includes(st.prop?.userData.id) ? st.prop : null);
    const aimRod = () => {
        if (!st.rod || !handFrame || (st.sit && !st.rod.seated)) { if (heldRod()) holdProp(null); return; }
        holdProp(ROD_PROPS[st.rod.level || 0]);
        const arm = bones.get('UpperArmR');
        if (arm && st.rod.swing) {
            group.getWorldQuaternion(turnQ); side.set(1, 0, 0).applyQuaternion(turnQ);
            arm.parent.getWorldQuaternion(boneQ).invert();
            arm.quaternion.premultiply(turnQ.setFromAxisAngle(side.applyQuaternion(boneQ), THREE.MathUtils.degToRad(st.rod.swing)));
        }
        group.updateMatrixWorld(true);
        handFrame.bone.getWorldQuaternion(boneQ).invert(); group.getWorldQuaternion(turnQ);
        st.prop.quaternion.copy(boneQ).multiply(turnQ).multiply(boneQ.setFromAxisAngle(side.set(1, 0, 0), -THREE.MathUtils.degToRad(st.rod.pitch)));
        st.prop.updateMatrixWorld(true);
    };
    // Caixote: fica entre as duas mãos, na frente do peito.
    let crate = null;
    const wristL = bones.get('WristL'), wristR = bones.get('WristR');
    const pairArms = createPartnerArms(bones);
    const wl = new THREE.Vector3(), wr = new THREE.Vector3();
    const placeCrate = () => {
        if (!crate?.visible || !wristL || !wristR) return;
        wristL.getWorldPosition(wl); wristR.getWorldPosition(wr);
        group.worldToLocal(wl); group.worldToLocal(wr);
        crate.position.copy(wl).add(wr).multiplyScalar(0.5);
        crate.position.z += 0.07;
        crate.position.y -= 0.02;
    };

    // ---------- Ações ----------
    // act('Water', { speed, prop, from, upTo, keep }): toca uma vez por cima da base. Andar cancela, a não ser com keep.
    // left: objeto da outra mão. loop: repete sem parar, até andar ou rest().
    const act = (name, { speed = 1, prop = null, left = null, from = 0, upTo = 0, keep = false, loop = false } = {}) => {
        if (name === 'Hoe') ensureHoe();
        const real = has(name) ? name : 'Interact';
        const a = action(real);
        if (!a) return 0;
        const sp = real === name ? speed : 1.4;
        if (st.shot && st.shot !== a) st.shot.fadeOut(0.12);
        a.reset();
        if (loop) a.setLoop(THREE.LoopRepeat, Infinity); else a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
        a.time = real === name ? from : 0;
        a.setEffectiveTimeScale(sp).setEffectiveWeight(1).fadeIn(0.12).play();
        if (st.base) { st.base.fadeOut(0.12); st.base = null; st.baseName = ''; }
        st.shot = a;
        st.shotKeep = keep;
        st.shotLeft = loop ? Infinity : (((real === name && upTo) || a.getClip().duration) - a.time) / sp;
        holdProp(prop, left);
        return st.shotLeft;
    };
    const endShot = (fade = FADE, hold = false) => {
        if (!st.shot) return;
        st.shot.fadeOut(fade);
        st.shot = null;
        if (!hold) holdProp(null);
    };

    // Deitar: senta e, em seguida, o corpo tomba para trás em volta do quadril. Levantar faz o caminho de volta.
    const lieStep = dt => {
        if (!st.lie && !st.lieT) return;
        const was = st.lieT;
        st.lieT = st.lie ? Math.min(1, was + dt / LIE.time) : Math.max(0, was - dt / LIE.up);
        if (was <= 0 && st.lieT > 0) endShot(0.3);
        const smooth = k => k * k * (3 - 2 * k), e = smooth(Math.max(0, st.lieT)), pose = api.sitPose;
        const flat = st.lie && st.lieT > LIE.flat ? 1 : 0;
        st.flat = THREE.MathUtils.clamp(st.flat + (flat ? dt / 0.3 : -dt / 0.12), 0, 1);
        // O quadril fica parado no colchão: o corpo gira em volta dele, sentado no começo e reto no fim.
        const f = smooth(st.flat), h = pose?.height || 0, b = pose?.back || 0;
        const y = (h + LIE.thigh) * (1 - f) + LIE.hip * f, z = -b * (1 - f), a = -LIE.turn * e;
        tilt.rotation.x = a;
        tilt.position.set(0, h + LIE.thigh * (1 - e) + LIE.back * e - (y * Math.cos(a) - z * Math.sin(a)), -b - (y * Math.sin(a) + z * Math.cos(a)));
        if (!st.lie && !st.lieT) { st.flat = 0; tilt.rotation.x = 0; tilt.position.set(0, 0, 0); }
    };

    const tmpRef = { walk: LOCO.walkRef, run: LOCO.runRef };
    let clothTime = 0, clothMotion = 0, clothVelocity = 0;
    const update = (dt, moving, intensity = 1, opts = {}) => {
        const gait = opts.gait || (intensity > 0.6 ? 'run' : 'walk');
        const speed = opts.speed ?? (gait === 'run' ? tmpRef.run : tmpRef.walk) * Math.min(1, intensity);
        const air = !!opts.airborne;
        if (air !== st.air) {
            st.air = air;
            if (!air && has('JumpLand') && !moving && !st.sit) act('JumpLand', { speed: 1.7, from: 0.12, upTo: 0.9 });
        }
        if (st.shot) {
            st.shotLeft -= dt;
            if ((moving && !st.shotKeep) || st.shotLeft <= FADE * 0.5) endShot(moving ? 0.15 : FADE);
        }
        st.idle = moving || st.shot || air || opts.paired ? 0 : st.idle + dt;

        lieStep(dt);

        // Base desejada.
        let name, ts = 1;
        if (st.lie && st.lieT > LIE.flat) name = LOCO.idle; // deitado: o corpo reto, inclinado pelo tilt
        else if (st.sit) name = has('Sit') ? 'Sit' : 'Idle';
        else if (air && has('JumpAir')) name = 'JumpAir';
        else if (moving) {
            const run = gait === 'run' && has(LOCO.run);
            name = run ? LOCO.run : LOCO.walk;
            ts = Math.max(0.55, Math.min(1.6, speed / (run ? LOCO.runRef : LOCO.walkRef)));
        } else name = st.idle > 9 && !st.carry && has('FoldArms') ? 'FoldArms' : LOCO.idle;
        // O que os braços fazem por cima do andar: segurar a vara de pesca ou o caixote.
        // Sentado à mesa, só os braços comem.
        if (st.bite > 0) st.bite -= dt;
        const biting = st.sit && !st.lie && st.bite > 0 && has('Eat'), hold = biting ? 'Eat' : st.sit || air || opts.paired ? '' : st.rod && has('Lantern') ? 'Lantern' : st.carry && has('Carry') ? 'Carry' : '';
        if (hold && name === 'FoldArms') name = LOCO.idle;
        if (hold && (biting || name === LOCO.idle || name === LOCO.walk || name === LOCO.run)) name = part(name, false);
        if (!st.shot) fadeBase(name, ts, st.lie ? 0.3 : FADE);

        // Parte de cima do corpo, na pose de segurar.
        const showHold = !!hold && !st.shot;
        if (showHold && st.carryName !== hold) {
            st.carryAct?.fadeOut(FADE);
            st.carryName = hold;
            st.carryAct = action(part(hold, true));
            st.carryAct?.reset().setEffectiveWeight(1).fadeIn(FADE).play();
        } else if (!showHold && st.carryAct) {
            st.carryAct.fadeOut(FADE);
            st.carryAct = null; st.carryName = '';
        }
        if (st.carryAct) st.carryAct.setEffectiveTimeScale(biting ? 1.15 : moving ? ts : 0.3);
        if (crate) crate.visible = showHold && hold === 'Carry' && !st.carry.empty;

        pairArms.reset();
        mixer.update(dt);
        aimRod();
        const speedBlend = Math.min(1, Math.max(0.25, (Number(opts.speed) || 0) / LOCO.runRef));
        const targetClothMotion = !clothingMotionEnabled ? 0 : air ? 0.92 : moving ? speedBlend : st.sit ? 0.04 : 0.08;
        clothVelocity += ((targetClothMotion - clothMotion) * 24 - clothVelocity * 8) * dt;
        clothMotion = THREE.MathUtils.clamp(clothMotion + clothVelocity * dt, 0, 1);
        clothTime += dt;
        rig.setMotion(clothTime, clothMotion);
        face?.update(dt);
        placeCrate();
    };

    const api = {
        group,
        update,
        reachPartner: pairArms.reach,
        turnPartner: pairArms.turn,
        has,
        act,
        // Compatível com o personagem provisório.
        swing: () => act('Interact', { speed: 1.4 }),
        setMood: mood => {
            if (mood === 'happy' || mood === 'wave' || mood === 'yes') face?.express('happy', mood === 'happy' ? 1.4 : 1.8);
            if (mood === 'wave') act('Wave');
            else if (mood === 'no') act('No', { speed: 1.5, upTo: 1.9 });
            else if (mood === 'yes') act('Yes', { speed: 1.4, upTo: 1.8 });
        },
        // Versão leve para quem está longe (só o boneco do Elo tem).
        lighten: async () => rig.lighten?.(),
        setFar: far => rig.setFar?.(far),
        // Para a ação. hold: continua com a ferramenta na mão (o ferreiro olhando a peça).
        rest: (hold = false) => { endShot(FADE, hold); if (!hold) holdProp(null); },
        // Em que segundo está esta ação agora; -1 se não está tocando.
        shotTime: name => (st.shot && st.shot === actions.get(name) ? st.shot.time : -1),
        // Leva a ação que está tocando para um ponto dela: com act(..., { speed: 0 }), quem chama controla o vaivém do braço (mexer a panela).
        shotTo: (name, time) => { if (st.shot && st.shot === actions.get(name)) st.shot.time = time; },
        // A mão direita, no mundo.
        wrist: out => { if (!wristR) return false; wristR.getWorldPosition(out); return true; },
        // Carregar a colheita: { emoji, color } ou null. prop: outra coisa no lugar do caixote (a bandeja da estalagem).
        // empty: só a pose, com as mãos livres para outro objeto (o peixe). hands: o ponto entre elas, no mundo.
        carry: item => {
            if (!item || item.empty) { st.carry = item || null; return; }
            const id = item.prop || 'crate';
            if (crate?.userData.id !== id) { if (crate) group.remove(crate); crate = makeProp(id); crate.userData.id = id; crate.visible = false; if (rig.elo && item.prop) crate.scale.setScalar(ELO_PROP_SCALE); group.add(crate); }
            if (st.carry?.emoji !== item.emoji || st.carry?.prop !== item.prop) fillCrate(crate, item);
            st.carry = item;
        },
        hands: out => { if (!wristL || !wristR) return false; wristL.getWorldPosition(wl); wristR.getWorldPosition(wr); out.copy(wl).add(wr).multiplyScalar(0.5); return true; },
        // Pescar: rod({ swing, pitch, level }) segura a vara (os ângulos podem mudar a cada quadro); null guarda. rodTip: a ponta, no mundo.
        rod: aim => { st.rod = aim; },
        get rodProp() { return heldRod(); },
        rodTip: out => { const rod = heldRod(), top = rod && rodTop(rod); if (!top) return false; rod.localToWorld(out.copy(top)); return true; },
        // Sentar (true) e levantar (false). Devolve quanto tempo a animação leva.
        sit: on => {
            if (on === st.sit) return 0;
            st.sit = on;
            endShot(0.1);
            return on ? act('SitDown', { keep: true, upTo: 1.2 }) : act('StandUp', { keep: true, speed: 1.3 });
        },
        get sitting() { return st.sit; },
        // Comer sentado: uma mordida, sem levantar.
        bite: () => { st.bite = (clips.get('Eat')?.duration || 2) / 1.15 - FADE; },
        // Deitar na cama (já chamando sit(true)); asleep fecha os olhos.
        lie: (on, asleep = false) => {
            if (on !== st.lie) { st.lie = on; if (on) st.lieT = -LIE.wait / LIE.time; else st.lieT = Math.max(0, st.lieT); }
            if (asleep !== st.asleep) { st.asleep = asleep; face?.express(asleep ? 'blink' : '', asleep ? Infinity : 0); }
        },
        // Pose sentada, em relação à origem do personagem (os pés): altura de baixo das coxas e quanto o
        // quadril fica para trás. null enquanto as animações de sentar não chegaram.
        get sitPose() {
            if (rig.sitPose) return rig.sitPose;
            const clip = clips.get('Sit'), thigh = model.userData.restPose.get('UpperLegL')?.p;
            if (!clip || !thigh) return null;
            const first = name => clip.tracks.find(t => t.name === `${name}.position`)?.values || [0, 0, 0];
            const k = bones.get('Root').getWorldScale(new THREE.Vector3()).y, root = first('Root'), body = first('Body');
            return { height: (root[1] + body[1] + thigh.y) * k - THIGH_RADIUS, back: -(root[2] + body[2] + thigh.z) * k };
        },
        jumped: () => { if (has('JumpStart') && !st.sit) act('JumpStart', { speed: 1.6, from: 0.55, upTo: 0.95, keep: true }); },
        face,
        debug: { rig, clips, actions, st, holdProp, bones, LOCO, PROP_GRIP, act, mixer, model, handFrame, face },
        dispose: () => { mixer.stopAllAction(); mixer.uncacheRoot(model); rig.dispose(); }
    };
    return api;
}
