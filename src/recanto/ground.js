// Recanto do Elo · o chão pintado: grama da estação, terra, areia e calçamento num desenho só.
// Um mapa pequeno (canvas) diz o que existe em cada ponto; o material mistura os azulejos de textures/ (feitos em
// scripts/blender/ground.py) com a borda irregular. Quem põe um caminho chama `set(dono, formas)`; chamar de novo troca.
//   forma: { kind: 'earth' | 'sand' | 'cobble', x, z, w, d, r? } (retângulo, r: canto) ou { kind, x, z, rx, rz? } (elipse)
//          ou { kind, line: [[x, z], …], w } (caminho)

import * as THREE from 'three';

const URL = `${import.meta.env.BASE_URL || '/'}recanto/textures/`;
const PER_METER = 10; // pontos do mapa por metro
const KINDS = { earth: '#f00', sand: '#0f0', cobble: '#00f' };
// Grama por estação: [sombra, luz, mancha]. No inverno é neve.
const GRASS = [['#4f9f4c', '#b4e67c', '#8fd062'], ['#5da03c', '#c3e674', '#a5cf52'], ['#8d8a3a', '#dcc874', '#c79a4a'], ['#a9bfd6', '#fbfdff', '#dfeaf5']];
const shared = { uGrass: { value: null }, uEarth: { value: null }, uCobble: { value: null }, uLow: { value: new THREE.Color() }, uHigh: { value: new THREE.Color() }, uSpot: { value: new THREE.Color() }, uIce: { value: 0 } };
const loader = new THREE.TextureLoader();
const flat = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255]), 1, 1);
flat.needsUpdate = true;

const textures = () => Object.entries({ uGrass: 'grass', uEarth: 'earth', uCobble: 'cobble' }).forEach(([key, file]) => {
    if (shared[key].value) return;
    shared[key].value = flat; // até a textura chegar, um cinza liso
    loader.load(`${URL}${file}.webp`, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; shared[key].value = t; });
});

export const setGroundSeason = season => {
    const [low, high, spot] = GRASS[season];
    shared.uLow.value.set(low); shared.uHigh.value.set(high); shared.uSpot.value.set(spot); shared.uIce.value = season === 3 ? 1 : 0;
};
setGroundSeason(0);

// x, z: centro no mundo; half: metade do lado que pode ter caminho; size: lado da malha (o resto é só grama).
export function createGround({ x = 0, z = 0, half, size, reach = half + 4 }) {
    textures();
    const canvas = document.createElement('canvas'), side = Math.round(reach * 2 * PER_METER), g = canvas.getContext('2d');
    canvas.width = canvas.height = side;
    const mask = new THREE.CanvasTexture(canvas), layers = new Map();
    mask.generateMipmaps = false; mask.minFilter = THREE.LinearFilter; mask.flipY = false;
    const material = new THREE.MeshLambertMaterial({ color: '#ffffff' });
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, shared, { uMask: { value: mask }, uArea: { value: new THREE.Vector3(x - reach, z - reach, reach * 2) } });
        shader.vertexShader = `varying vec2 vGround;\n${shader.vertexShader.replace('#include <project_vertex>', 'vGround = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>')}`;
        shader.fragmentShader = `varying vec2 vGround; uniform sampler2D uGrass, uEarth, uCobble, uMask; uniform vec3 uArea, uLow, uHigh, uSpot; uniform float uIce;
            vec3 eloLinear(vec3 c) { return pow(c, vec3(2.2)); }\n${shader.fragmentShader.replace('#include <map_fragment>', `
            vec2 p = vGround;
            float big = sin(p.x * 0.31 + sin(p.y * 0.23) * 1.7) * 0.5 + sin(p.y * 0.37 + sin(p.x * 0.29) * 1.9) * 0.5;
            float grassTone = texture2D(uGrass, p / 4.0).r * 0.72 + texture2D(uGrass, vec2(p.y, -p.x) / 9.7).r * 0.28, earthTone = texture2D(uEarth, p / 3.0).r, cobbleTone = texture2D(uCobble, p / 3.0).r;
            vec3 turf = mix(uLow, uHigh, smoothstep(0.22, 0.86, mix(grassTone, 0.62, uIce * 0.55)));
            turf = mix(turf, uSpot * (0.72 + 0.5 * grassTone), 0.42 * smoothstep(0.05, 0.9, big));
            vec3 m = texture2D(uMask, (p - uArea.xy) / uArea.z).rgb * step(0.0, min(min(p.x - uArea.x, uArea.x + uArea.z - p.x), min(p.y - uArea.y, uArea.y + uArea.z - p.y)));
            float ragged = (grassTone - 0.5) * 0.75;
            float cover = m.r + m.g + m.b, k = smoothstep(0.42, 0.58, cover - ragged);
            vec3 soil = mix(eloLinear(vec3(0.56, 0.36, 0.24)), eloLinear(vec3(0.98, 0.83, 0.62)), smoothstep(0.18, 0.92, earthTone + 0.04 * big));
            vec3 beach = mix(eloLinear(vec3(0.84, 0.70, 0.46)), eloLinear(vec3(1.0, 0.94, 0.76)), smoothstep(0.2, 0.85, earthTone));
            vec3 paving = mix(eloLinear(vec3(0.33, 0.29, 0.30)), eloLinear(vec3(0.91, 0.86, 0.79)), smoothstep(0.1, 0.95, cobbleTone));
            vec3 path = (soil * m.r + beach * m.g + paving * m.b) / max(cover, 0.001);
            path = mix(path, vec3(0.80, 0.86, 0.94), uIce * 0.5 * smoothstep(0.35, 0.8, 0.5 + 0.5 * sin(p.x * 1.9 + sin(p.y * 1.3) * 2.0) * sin(p.y * 1.7 + sin(p.x * 0.9)) - (m.b * 0.2)));
            turf *= 1.0 - 0.3 * smoothstep(0.1, 0.45, cover) * (1.0 - k);
            path *= 1.0 - 0.28 * (1.0 - smoothstep(0.5, 0.95, cover - ragged * 0.5));
            diffuseColor.rgb *= mix(turf, path, k);`)}`;
    };
    material.customProgramCacheKey = () => 'elo-ground';
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material);
    mesh.receiveShadow = true;

    const draw = () => {
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, side, side);
        g.setTransform(PER_METER, 0, 0, PER_METER, (reach - x) * PER_METER, (reach - z) * PER_METER);
        g.lineCap = g.lineJoin = 'round';
        // Três passadas, da mais larga e fraca à do tamanho certo: a borda sai macia sem depender de filtro do navegador.
        const all = [...layers.values()].flat();
        [[0.16, 0.35], [0.06, 0.5], [0, 1]].forEach(([grow, alpha]) => all.forEach(s => {
            g.globalAlpha = alpha; g.fillStyle = g.strokeStyle = KINDS[s.kind];
            g.beginPath();
            if (s.line) { s.line.forEach(([px, pz], i) => (i ? g.lineTo(px, pz) : g.moveTo(px, pz))); g.lineWidth = s.w + grow * 2; g.stroke(); return; }
            if (s.rx) g.ellipse(s.x, s.z, s.rx + grow, (s.rz || s.rx) + grow, 0, 0, Math.PI * 2);
            else { const w = s.w + grow * 2, d = s.d + grow * 2; g.roundRect ? g.roundRect(s.x - w / 2, s.z - d / 2, w, d, Math.min(w, d) / 2 * (s.r ?? 0.5)) : g.rect(s.x - w / 2, s.z - d / 2, w, d); }
            g.fill();
        }));
        mask.needsUpdate = true;
    };
    let queued = false;
    draw();
    return {
        mesh, material,
        set: (owner, shapes) => {
            layers.set(owner, shapes);
            if (queued) return;
            queued = true;
            queueMicrotask(() => { queued = false; draw(); });
        },
        dispose: () => { mask.dispose(); material.dispose(); mesh.geometry.dispose(); }
    };
}
