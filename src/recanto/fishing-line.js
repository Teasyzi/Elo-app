// Recanto do Elo · a vara que enverga e a linha de pesca, de quem joga (fishing.js) e do par (live-fishing.js).

import * as THREE from 'three';

export const ROD_PROPS = ['rod', 'rod1', 'rod2']; // um modelo por nível de vara (props.js)
const POINTS = 26;
const v = new THREE.Vector3(), v2 = new THREE.Vector3(), side = new THREE.Vector3();
const clamp = k => Math.min(1, Math.max(0, k));

// A ponta da vara, de onde sai a linha: o ponto do modelo mais longe da mão. null enquanto o modelo não chegou.
const tops = new Map();
export const rodTop = prop => {
    const { id } = prop.userData;
    if (tops.has(id)) return tops.get(id);
    const top = new THREE.Vector3(0, 0, -Infinity), into = new THREE.Matrix4();
    prop.updateWorldMatrix(true, true);
    into.copy(prop.matrixWorld).invert();
    prop.traverse(mesh => {
        const at = mesh.isMesh && mesh.geometry.attributes.position;
        for (let i = 0; i < (at?.count || 0); i++) { v.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(into); if (v.z > top.z) top.copy(v); }
    });
    if (top.z < 0) return null;
    tops.set(id, top);
    return top;
};

// Enverga a vara. Os pontos do modelo vêm comprimidos em inteiros: aqui eles viram números comuns, numa cópia só desta vara.
export function createRodBend() {
    let rod = null;
    const release = () => { rod?.parts.forEach(({ geometry }) => geometry.dispose()); rod = null; };
    const take = prop => {
        if (rod?.prop === prop) return rod;
        release();
        const top = prop && rodTop(prop);
        if (!top) return null;
        const parts = [];
        prop.traverse(mesh => {
            if (!mesh.isMesh) return;
            const old = mesh.geometry.attributes.position, plain = new Float32Array(old.count * 3), geometry = mesh.geometry.clone();
            for (let i = 0; i < old.count; i++) v.fromBufferAttribute(old, i).applyMatrix4(mesh.matrix).toArray(plain, i * 3);
            geometry.setAttribute('position', new THREE.BufferAttribute(plain, 3));
            mesh.geometry = geometry; mesh.matrix.identity(); mesh.frustumCulled = false;
            parts.push({ geometry, base: plain.slice() });
        });
        return rod = { prop, parts, top };
    };
    return {
        // Puxa a ponta na direção de `toward` (mundo) e devolve em `tip` onde ela ficou. false: não há vara na mão.
        bend(prop, toward, amount, tip) {
            const r = take(prop);
            if (!r) return false;
            prop.updateWorldMatrix(true, false);
            prop.worldToLocal(v.copy(toward)).sub(r.top);
            v.z = Math.min(v.z, 0) * 0.35;
            v.multiplyScalar(amount / (v.length() || 1));
            v.z -= amount * 0.16; // a ponta também recua
            for (const { geometry, base } of r.parts) {
                const at = geometry.attributes.position, a = at.array;
                for (let i = 0; i < a.length; i += 3) {
                    const k = Math.max(0, base[i + 2] / r.top.z), w = k * k * (0.75 + 0.25 * k);
                    a[i] = base[i] + v.x * w; a[i + 1] = base[i + 1] + v.y * w; a[i + 2] = base[i + 2] + v.z * w;
                }
                at.needsUpdate = true;
            }
            prop.localToWorld(tip.copy(r.top).add(v));
            return true;
        },
        dispose: release
    };
}

const CALM = new THREE.Color('#fffdf3'), ICE = new THREE.Color('#5a6b7c'), WARM = new THREE.Color('#ffc21a'), HOT = new THREE.Color('#ff3b30');
// A linha é uma fita fina virada para a câmera: aparece bem no celular e muda de cor com a força.
export function createFishingLine(group) {
    const cord = new Float32Array(POINTS * 6), index = [];
    for (let i = 0; i < POINTS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(cord, 3)).setIndex(index);
    const material = new THREE.MeshBasicMaterial({ color: CALM, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = mesh.visible = false;
    mesh.userData.seeThrough = mesh.userData.glass = true;
    group.add(mesh);
    return {
        get visible() { return mesh.visible; },
        set visible(on) { mesh.visible = on; },
        // De a até b, com a barriga da linha frouxa (slack). eye: onde está a câmera.
        draw(a, b, slack, eye) {
            for (let i = 0; i < POINTS; i++) {
                const k = i / (POINTS - 1);
                v.lerpVectors(a, b, k); v.y -= slack * 4 * k * (1 - k);
                v2.subVectors(b, a); v2.y -= slack * 4 * (1 - 2 * k);
                side.copy(eye).sub(v).cross(v2).normalize().multiplyScalar(Math.max(0.006, v.distanceTo(eye) * 0.0016));
                cord.set([v.x + side.x, v.y + side.y, v.z + side.z, v.x - side.x, v.y - side.y, v.z - side.z], i * 6);
            }
            geometry.attributes.position.needsUpdate = true;
        },
        // pull: a força, de 0 a 1. No gelo claro, a linha frouxa fica escura.
        tint(pull, ice) {
            if (pull < 0.55) material.color.copy(ice ? ICE : CALM).lerp(WARM, clamp((pull - 0.3) / 0.25));
            else material.color.copy(WARM).lerp(HOT, clamp((pull - 0.55) / 0.3));
        },
        dispose() { group.remove(mesh); geometry.dispose(); material.dispose(); }
    };
}
