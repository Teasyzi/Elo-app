// Recanto do Elo · a casa por fora: telhado, paredes, janelas com floreira, varanda, porta que abre, chaminé com fumaça
// e luzes à noite. Os modelos vêm do Blender (scripts/blender/houses.py → models/houses/<casa>.glb), em partes soltas,
// porque o casal muda a porta e as janelas de lugar; aqui as partes viram poucas malhas, já com as cores escolhidas.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { snowInto } from './painted.js';

const URL = `${import.meta.env.BASE_URL || '/'}recanto/models/houses/`;
const DOOR_HALF = 0.57;       // metade da folha da porta (m)
const SMOKE_PUFFS = 5;
const TINTS = [null, 'roof', 'wall', 'door'];
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

// ---------- Materiais ----------
// O alfa da textura diz quanto a cor do casal entra naquele ponto (1 nada, 0,5 toda); a da malha traz essa cor (rgb) e a luz de contato (a).
const tinted = (map, name) => {
    const material = new THREE.MeshLambertMaterial({ name, map, vertexColors: true, shadowSide: name === 'roof' ? THREE.DoubleSide : null }); // a telha é uma folha só: sem os dois lados, vaza sol na sombra
    material.onBeforeCompile = shader => {
        const snow = name === 'glass' ? '' : snowInto(shader, 1, 2.2); // só do alto do telhado para cima: a porta e o lado de dentro ficam secos
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <map_fragment>', 'vec4 eloPaint = texture2D(map, vMapUv);\ndiffuseColor.rgb *= eloPaint.rgb;')
            .replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vec3(1.0), vColor.rgb, clamp((1.0 - eloPaint.a) * 2.0, 0.0, 1.0)) * mix(vec3(0.4, 0.36, 0.5), vec3(1.0), vColor.a);\n' + snow)
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(vec3(1.62, 1.47, 1.4), vec3(1.1), clamp(dot(reflectedLight.directDiffuse, vec3(0.8)), 0.0, 1.0));'); // a fachada costuma ficar contra o sol: a luz que volta do chão clareia a sombra
    };
    material.customProgramCacheKey = () => `elo-house-${name === 'glass'}`;
    return material;
};
const glasses = new Set(); // vidros e lampiões de todas as casas: acendem juntos
const glassOf = map => {
    const material = tinted(map, 'glass');
    material.emissiveMap = map; material.emissive = new THREE.Color('#ffb454'); material.emissiveIntensity = 0;
    glasses.add(material);
    return material;
};

let softMap = null;
const soft = () => { // bolinha de borda macia: fumaça e clarão dos lampiões
    if (softMap) return softMap;
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 64;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return (softMap = new THREE.CanvasTexture(c));
};
let haloMaterial = null, poolMaterial = null;
const lights = () => {
    haloMaterial ||= new THREE.SpriteMaterial({ map: soft(), color: '#ffc06a', blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false });
    poolMaterial ||= new THREE.MeshBasicMaterial({ map: soft(), color: '#ff9d45', blending: THREE.AdditiveBlending, transparent: true, opacity: 0.34, depthWrite: false });
};

// ---------- Arquivo ----------
const kits = new Map(), ready = new Map();
export const outsideOf = id => ready.get(id) || null;
export const loadOutside = id => {
    if (!kits.has(id)) {
        const promise = loader.loadAsync(`${URL}${id}.glb`).then(gltf => {
            const parts = {}, materials = {}, v = new THREE.Vector3(), { smoke = [], lamps = [], posts = [] } = gltf.scene.userData;
            gltf.scene.updateMatrixWorld(true);
            gltf.scene.traverse(o => {
                if (!o.isMesh) return;
                const { position: p, normal: n, uv, _tint: t, _light: l } = o.geometry.attributes, count = p.count, part = o.parent.name, kind = o.material.name;
                const data = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), tint: new Uint8Array(count), light: new Float32Array(count), index: Uint32Array.from(o.geometry.index.array) };
                for (let i = 0; i < count; i++) {
                    v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(data.position, i * 3);
                    v.fromBufferAttribute(n, i).normalize().toArray(data.normal, i * 3);
                    data.uv[i * 2] = uv.getX(i); data.uv[i * 2 + 1] = uv.getY(i); data.tint[i] = t.getX(i); data.light[i] = l.getX(i) / 255;
                }
                (parts[part] ||= {})[kind] = data;
                if (!materials[kind]) {
                    const map = o.material.map;
                    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; map.needsUpdate = true;
                    materials[kind] = kind === 'glass' ? glassOf(map) : tinted(map, kind);
                }
                o.geometry.dispose();
            });
            const kit = { parts, materials, smoke, lamps, posts };
            ready.set(id, kit);
            return kit;
        });
        promise.catch(() => kits.delete(id));
        kits.set(id, promise);
    }
    return kits.get(id);
};

// ---------- Montagem ----------
const spot = (x, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
// Junta as cópias de uma parte (uma por matriz) numa malha por material, com as cores do casal.
const make = (kit, list, colors) => {
    const group = new THREE.Group(), byKind = new Map(), tints = TINTS.map(t => new THREE.Color(t ? colors[t] : '#ffffff')), v = new THREE.Vector3(), m3 = new THREE.Matrix3();
    list.forEach(([part, matrix]) => Object.entries(kit.parts[part] || {}).forEach(([kind, data]) => { if (!byKind.has(kind)) byKind.set(kind, []); byKind.get(kind).push([data, matrix]); }));
    byKind.forEach((copies, kind) => {
        const count = copies.reduce((s, [d]) => s + d.tint.length, 0), total = copies.reduce((s, [d]) => s + d.index.length, 0);
        const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2), color = new Float32Array(count * 4), index = count > 65535 ? new Uint32Array(total) : new Uint16Array(total);
        let at = 0, i0 = 0;
        copies.forEach(([d, matrix]) => {
            m3.setFromMatrix4(matrix); uv.set(d.uv, at * 2);
            for (let i = 0; i < d.tint.length; i++) {
                v.fromArray(d.position, i * 3).applyMatrix4(matrix).toArray(position, (at + i) * 3);
                v.fromArray(d.normal, i * 3).applyMatrix3(m3).toArray(normal, (at + i) * 3);
                const c = tints[d.tint[i]];
                color.set([c.r, c.g, c.b, d.light[i]], (at + i) * 4);
            }
            for (let i = 0; i < d.index.length; i++) index[i0 + i] = d.index[i] + at;
            at += d.tint.length; i0 += d.index.length;
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(color, 4));
        g.setIndex(new THREE.BufferAttribute(index, 1));
        const mesh = new THREE.Mesh(g, kit.materials[kind]);
        mesh.userData.seeThrough = true; // a câmera não para em enfeite: quem segura a câmera são as paredes e a sombra do telhado
        if (kind === 'glass') mesh.userData.glass = true;
        group.add(mesh);
    });
    return group;
};

const TURN = { back: Math.PI, front: 0, left: -Math.PI / 2, right: Math.PI / 2 };
const face = (model, side, pos, half) => (side === 'back' ? [pos, -model.d / 2 - half] : side === 'front' ? [pos, model.d / 2 + half] : side === 'left' ? [-model.w / 2 - half, pos] : [model.w / 2 + half, pos]);

// Tudo o que uma casa tem por fora. `half`: metade da espessura da parede.
export function dressHouse(kit, model, colors, half) {
    const D = model.d / 2 + half, door = model.doorX;
    // Fica preso na casa e some quando alguém entra: telhado, oitões, varanda, chaminé.
    const posts = [];
    if (kit.parts.post) { // varanda corrida: colunas de dois em dois metros, menos na frente da porta
        const n = Math.round(model.w / 2);
        for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * (model.w - 0.4); if (Math.abs(x - door) > 0.85) posts.push([x, D + 1.35]); }
        for (const s of [-1, 1]) { const x = door + s * 0.95; if (Math.abs(x) < model.w / 2 && !posts.some(([p]) => Math.abs(p - x) < 0.7)) posts.push([x, D + 1.35]); }
    }
    const top = make(kit, [['top', spot(0, 0)], ['porch', spot(door, D)], ...posts.map(([x, z]) => ['post', spot(x, z)])], colors);
    const pillars = [...posts.map(([x, z]) => [x, z, 0.1]), ...kit.posts.map(([x, z, r]) => [door + x, D + z, r])];

    // Folha de fora de um trecho da parede (a0 a a1), na altura 0–1: quem chama estica junto com a parede.
    const wallSheet = (side, a0, a1) => {
        const g = new THREE.PlaneGeometry(a1 - a0, 1).translate(0, 0.5, 0), uv = g.attributes.uv, c = new THREE.Color(colors.wall), flip = side === 'back' || side === 'right' ? -1 : 1;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (flip * (a0 + a1) / 2 + g.attributes.position.getX(i)) / 3, 1 - uv.getY(i));
        g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(uv.count * 4).map((_, i) => [c.r, c.g, c.b, 1][i % 4]), 4));
        const mesh = new THREE.Mesh(g, kit.materials.wall);
        mesh.rotation.y = TURN[side];
        mesh.userData.seeThrough = true;
        return mesh;
    };
    const windows = side => { // por fora com floreira e, do outro lado da parede, com cortina
        const list = model.windows.filter(([, s]) => s === side).flatMap(([pos]) => [['window', spot(...face(model, side, pos, half), TURN[side])], ['inside', spot(...face(model, side, pos, -half), TURN[side] + Math.PI)]]);
        return list.length ? make(kit, list, colors) : null;
    };

    // Porta: o batente fica na parede; a folha gira na dobradiça da esquerda, para dentro.
    const frame = make(kit, [['frame', spot(door, D)]], colors), leaf = make(kit, [['leaf', spot(0, 0)]], colors), entrance = new THREE.Group();
    leaf.position.set(door - DOOR_HALF, 0, D - half * 0.9);
    entrance.add(frame, leaf);

    // À noite: clarão nos lampiões e no chão da entrada.
    lights();
    const night = new THREE.Group();
    kit.lamps.forEach(([x, y, z]) => { const s = new THREE.Sprite(haloMaterial); s.position.set(door + x, y, D + z); s.scale.setScalar(1.15); night.add(s); });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5, 4).rotateX(-Math.PI / 2), poolMaterial);
    pool.position.set(door, 0.075, D + 1.1); pool.renderOrder = 2; pool.userData.ownLight = pool.userData.glass = true;
    night.add(pool); night.visible = false;
    top.add(night);

    // Fumaça: bolinhas que sobem, crescem e somem.
    const puffs = kit.smoke.slice(0, 2).flatMap(([x, y, z], k) => Array.from({ length: SMOKE_PUFFS }, (_, i) => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: '#f4f1f6', transparent: true, opacity: 0, depthWrite: false }));
        s.userData = { x, y, z, at: i / SMOKE_PUFFS + k * 0.13 };
        top.add(s);
        return s;
    }));
    let open = 0;
    return {
        top, entrance, wallSheet, windows, pillars,
        // seconds: relógio do jogo; dt: passo; near: alguém perto da porta.
        update: (seconds, dt, near, isNight) => {
            open += ((near ? 1 : 0) - open) * (1 - Math.exp(-dt * (near ? 9 : 4)));
            leaf.rotation.y = open * 1.5;
            night.visible = isNight;
            if (top.parent?.visible) puffs.forEach((s, i) => {
                const { x, y, z, at } = s.userData, t = (seconds * 0.14 + at) % 1;
                s.position.set(x + Math.sin(t * 5 + i) * 0.14 * t + t * t * 0.7, y + t * 2.1, z - t * 0.25);
                s.scale.setScalar(0.28 + t * 0.95);
                s.material.opacity = Math.sin(Math.min(1, t * 1.15 + 0.06) * Math.PI) ** 0.8 * (isNight ? 0.2 : 0.5);
            });
        },
        dispose: () => puffs.forEach(s => s.material.dispose())
    };
}

export const setHouseLights = night => glasses.forEach(m => { m.emissiveIntensity = night ? 1.5 : 0; });
