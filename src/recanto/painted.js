// Recanto do Elo · materiais dos modelos feitos no Blender (scripts/recanto-world.mjs) e as estações do ano.
//   detail, glass e azulejos: cor pintada na textura; no inverno, neve no que está virado para cima.
//   leaf: a textura só tem claro e escuro; a cor vem daqui, entre um tom de sombra e um de luz, e muda com a estação.
// Vento, neve e cores são variáveis divididas por todos os materiais: trocar aqui muda o mapa inteiro.

import * as THREE from 'three';

// Tons [sombra, luz] por estação (primavera, verão, outono, inverno). A ordem é o `slot` de scripts/blender/leaves.py.
const LEAVES = [
    [['#2c7a4b', '#b9e86a'], ['#1d6b48', '#9fd957'], ['#a8431c', '#ffc04d'], ['#2b6a63', '#a9d3b0']], // copa verde
    [['#c2497f', '#ffd3e2'], ['#24704a', '#a9dc62'], ['#8e2233', '#ff8f4a'], ['#3b6672', '#b6d4cf']], // floresce e avermelha
    [['#17573f', '#7fc46a'], ['#12503f', '#74bd66'], ['#1c5440', '#8fb75c'], ['#174f4d', '#86bda0']], // pinheiro
    [['#2a7a45', '#a6e063'], ['#1f6d42', '#93d455'], ['#7c5a1f', '#e7c350'], ['#2d6b58', '#a2cfa2']], // moita
    [['#3a8f45', '#c6ee72'], ['#338640', '#b3e25f'], ['#86802f', '#e6d06a'], ['#4b8a72', '#c3e2c4']], // rasteira
    [['#15543a', '#6dbf4e'], ['#124d36', '#63b548'], ['#164c30', '#7db04a'], ['#17504a', '#7cba94']], // laranjeira
    // Plantações (crops.py): a mesma cor o ano todo.
    ...[['#2a7a3c', '#b6e65c'], ['#b06a18', '#ffe07a'], ['#3f9c40', '#e6f78c'], ['#8c1c48', '#93d65e'], ['#1c6a4c', '#96d878']].map(tones => Array(4).fill(tones)) // verde, palha, alface, beterraba, azulado
];
const shared = { uTime: { value: 0 }, uWind: { value: 0 }, uSnow: { value: 0 }, uLow: { value: LEAVES.map(() => new THREE.Color()) }, uHigh: { value: LEAVES.map(() => new THREE.Color()) }, uFocus: { value: new THREE.Vector3() } };

export const setSeason = season => {
    LEAVES.forEach((tones, i) => { shared.uLow.value[i].set(tones[season][0]); shared.uHigh.value[i].set(tones[season][1]); });
    shared.uSnow.value = season === 3 ? 1 : 0;
};
export const setWind = (seconds, strength) => { shared.uTime.value = seconds; shared.uWind.value = strength; };
export const snowLevel = shared.uSnow;
// Para onde a câmera olha: a folhagem que fica na frente disso abre uma janela redonda.
export const setFocus = (x, y, z) => shared.uFocus.value.set(x, y, z);
export const focus = shared.uFocus;
// A janela, para o fragment shader: precisa de uFocus e de vAt (o lugar no mundo). open: 0 fecha, 1 abre.
export const focusWindow = (open = '1.0') => `
                vec3 eloRay = uFocus - cameraPosition, eloTo = vAt - cameraPosition; float eloFar = dot(eloTo, eloRay) / dot(eloRay, eloRay);
                float eloGap = length(eloTo - eloRay * eloFar) / max(eloFar, 0.06), eloHide = smoothstep(0.93, 0.84, eloFar) * step(0.0, eloFar) * smoothstep(2.5, 1.5, eloGap) * ${open};
                if (eloHide > 0.02 && eloHide > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;`;
setSeason(0);

// Para cima (no mundo) e lugar no mundo: a neve pousa no que está deitado, com a borda quebrada.
const UP_VERTEX = `
    vec3 eloUp = objectNormal; vec4 eloAt = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
        eloUp = mat3(instanceMatrix) * eloUp; eloAt = instanceMatrix * eloAt;
    #endif
    vUp = normalize(mat3(modelMatrix) * eloUp).y; vAt = (modelMatrix * eloAt).xyz;`;
const SNOW = `
    float eloPatch(vec2 p) { return sin(p.x * 3.1 + sin(p.y * 2.3)) * 0.5 + sin(p.y * 4.7 + sin(p.x * 3.7) * 1.3) * 0.3 + sin((p.x + p.y) * 11.0) * 0.12; }`;
const BOUNCE = '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= mix(vec3(1.5, 1.4, 1.36), vec3(1.08), clamp(dot(reflectedLight.directDiffuse, vec3(0.8)), 0.0, 1.0));'; // a luz que volta do chão clareia o lado da sombra
// Neve num material que não é daqui (as casas): liga as variáveis e devolve a conta para juntar à cor.
export const snowInto = (shader, amount, from = -1) => {
    shader.uniforms.uSnow = shared.uSnow;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp; varying vec3 vAt;').replace('#include <project_vertex>', `${UP_VERTEX}\n#include <project_vertex>`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uSnow; varying float vUp; varying vec3 vAt;${SNOW}`);
    return `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.98), uSnow * ${amount.toFixed(2)} * step(${from.toFixed(2)}, vAt.y) * smoothstep(0.5, 0.72, vUp + 0.16 * eloPatch(vAt.xz * 1.7 + vAt.y)));`;
};
// Cor trocada pelo casal (móveis): até quatro partes, achadas na pintura pela cor de origem, sem mexer em sombra, costura e veio.
// how = liga, folga, claridade da cor de origem, pálida (a cor se mistura com branco: xadrez, listra). A mais parecida ganha.
const DYE = `
    uniform vec3 uDyeFrom[4], uDyeTo[4]; uniform vec4 uDyeHow[4];
    vec3 eloDye(vec3 c) {
        float m = max(max(c.r, c.g), max(c.b, 0.004)), best = 1.0; vec3 k = c / m, made = c;
        for (int i = 0; i < 4; i++) {
            vec4 how = uDyeHow[i]; vec3 gap = uDyeFrom[i] - 1.0, to = uDyeTo[i];
            float part = how.w > 0.5 ? clamp(dot(k - 1.0, gap) / max(dot(gap, gap), 0.001), 0.0, 1.15) : 1.0;
            float far = (distance(k, 1.0 + gap * part) + 0.5 * how.y * smoothstep(0.3, 0.08, part)) / how.y;
            if (how.y < 0.001 || far >= best) continue;
            best = far;
            vec3 dyed = mix(vec3(0.88), to, min(part, 1.0)) * m / mix(0.88, how.z, min(part, 1.0));
            made = how.x > 0.5 ? mix(c, min(dyed, vec3(1.0)), smoothstep(1.0, 0.62, far)) : c;
        }
        return made;
    }`;
const swap = (code, pairs) => pairs.reduce((c, [a, b]) => { if (!c.includes(a)) throw new Error(`painted.js: trecho não achado: ${a}`); return c.replace(a, b); }, code);

// Pintura pronta. light: a malha traz a luz de contato e a cor (azulejos, que são neutros). snow: 0 não pega neve.
// sky: a malha diz o que está a céu aberto; debaixo de telhado não neva. coat: pelagem, a cor que entra só onde o alfa da pintura deixa.
export const paintedMaterial = (map, { name = 'detail', light = false, sky = false, snow = 1, side = THREE.FrontSide, coat = null, dye = null } = {}) => {
    const material = new THREE.MeshLambertMaterial({ name, map, side, shadowSide: light ? THREE.DoubleSide : null, color: coat || '#ffffff' });
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, shared, dye);
        shader.vertexShader = swap(shader.vertexShader, [
            ['#include <common>', `#include <common>\nvarying float vUp; varying vec3 vAt;${light ? ' varying vec4 vLight; attribute vec4 _light;' : ''}${sky ? ' varying float vSky; attribute float _sky;' : ''}`],
            ['#include <project_vertex>', `${UP_VERTEX}${light ? '\nvLight = _light / 255.0;' : ''}${sky ? '\nvSky = _sky / 255.0;' : ''}\n#include <project_vertex>`]
        ]);
        shader.fragmentShader = swap(shader.fragmentShader, [
            ['#include <common>', `#include <common>\nuniform float uSnow; varying float vUp; varying vec3 vAt;${light ? ' varying vec4 vLight;' : ''}${sky ? ' varying float vSky;' : ''}${SNOW}${dye ? DYE : ''}`],
            ['#include <map_fragment>', `vec4 eloPaint = texture2D(map, vMapUv); ${dye ? 'eloPaint.rgb = eloDye(eloPaint.rgb); ' : ''}diffuseColor.rgb = eloPaint.rgb * ${coat ? 'mix(vec3(1.0), diffuseColor.rgb, clamp(2.0 - 2.0 * eloPaint.a, 0.0, 1.0))' : 'diffuseColor.rgb'};${light ? '\ndiffuseColor.rgb *= vLight.yzw * vLight.yzw * mix(vec3(0.42, 0.38, 0.52), vec3(1.0), vLight.x);' : ''}
                float eloSnow = uSnow * ${snow.toFixed(2)} * ${sky ? 'smoothstep(0.3, 0.7, vSky) * ' : ''}smoothstep(0.5, 0.72, vUp + 0.16 * eloPatch(vAt.xz * 1.7 + vAt.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 0.98), eloSnow);`],
            ...(dye ? [['#include <emissivemap_fragment>', '#ifdef USE_EMISSIVEMAP\ntotalEmissiveRadiance *= diffuseColor.rgb;\n#endif']] : []), // a cúpula do abajur acende na cor nova
            ['#include <lights_fragment_end>', BOUNCE]
        ]);
    };
    material.customProgramCacheKey = () => `elo-painted-${light}-${sky}-${snow}-${!!coat}-${!!dye}`;
    return material;
};

export const leafMaterial = map => {
    const material = new THREE.MeshLambertMaterial({ name: 'leaf', map, alphaTest: 0.42, side: THREE.DoubleSide });
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, shared);
        shader.vertexShader = swap(shader.vertexShader, [
            ['#include <common>', `#include <common>\nattribute vec4 _leaf; uniform float uTime, uWind; uniform vec3 uLow[${LEAVES.length}], uHigh[${LEAVES.length}]; varying float vUp, vTone, vHold; varying vec3 vAt, vLow, vHigh;`],
            ['#include <project_vertex>', `
                vec3 eloRoot = modelMatrix[3].xyz;
                #ifdef USE_INSTANCING
                    eloRoot += mat3(modelMatrix) * instanceMatrix[3].xyz;
                #endif
                float eloGust = sin(uTime * 1.3 + eloRoot.x * 0.4 + eloRoot.z * 0.3 + transformed.y * 0.6) + 0.4 * sin(uTime * 3.4 + transformed.x * 2.1 + eloRoot.z + transformed.z * 1.7);
                transformed.xz += vec2(0.035, 0.02) * eloGust * uWind * (_leaf.y / 255.0);
                ${UP_VERTEX}
                int eloSlot = int(_leaf.z + 0.5); float eloDice = fract(sin(dot(eloRoot.xz, vec2(12.99, 78.23))) * 43758.5);
                vTone = _leaf.x / 200.0 * (0.93 + 0.14 * eloDice); vHold = eloSlot > 5 ? 0.1 : eloSlot == 4 ? 0.3 : 1.0; // plantação e rasteira: só um pouco de neve, senão somem no chão branco
                vLow = uLow[eloSlot]; vHigh = uHigh[eloSlot] * mix(vec3(0.94, 0.99, 0.9), vec3(1.05, 1.0, 0.92), eloDice);
                #include <project_vertex>`]
        ]);
        shader.fragmentShader = swap(shader.fragmentShader, [
            ['#include <common>', `#include <common>\nuniform float uSnow; uniform vec3 uFocus; varying float vUp, vTone, vHold; varying vec3 vAt, vLow, vHigh;${SNOW}`],
            ['#include <map_fragment>', `${focusWindow()}
                vec4 eloPaint = texture2D(map, vMapUv); diffuseColor.a *= eloPaint.a;
                float eloLum = pow(eloPaint.r, 0.4545) * vTone; diffuseColor.rgb *= mix(vLow * (0.35 + eloLum), vHigh, smoothstep(0.24, 0.98, eloLum));
                float eloSnow = uSnow * vHold * smoothstep(0.5, 0.86, vUp + 0.14 * eloPatch(vAt.xz * 2.2 + vAt.y) + (eloLum - 0.66) * 0.75); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.9, 0.98) * (0.8 + 0.28 * eloLum), eloSnow);`],
            // A normal é a da copa inteira, não a do cartão: os dois lados recebem a mesma luz.
            ['#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'],
            ['#include <lights_fragment_end>', BOUNCE]
        ]);
    };
    material.customProgramCacheKey = () => 'elo-leaf';
    return material;
};

// Material de um pacote do Blender pelo nome, ou null se o modelo é de um pacote antigo.
export const blenderMaterial = (name, map, { _light: light, _sky: sky }) => {
    if (name === 'detail') return paintedMaterial(map, { sky: !!sky });
    if (name === 'indoor') return paintedMaterial(map, { name, snow: 0 }); // móveis e ferramentas: não pegam neve
    if (name === 'leaf') return leafMaterial(map);
    if (name === 'glass') {
        const m = paintedMaterial(map, { name, snow: 0 });
        m.emissiveMap = map; m.emissive = new THREE.Color('#ffb454'); m.emissiveIntensity = glow;
        glasses.add(m);
        return m;
    }
    if (!light) return null;
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; map.needsUpdate = true;
    return paintedMaterial(map, { name, light: true, sky: !!sky });
};
// O mesmo material com as cores do casal. parts: FURNITURE_PARTS do móvel; colors: item.c do save.
const dyed = new Map();
export const dyedMaterial = (base, parts, colors) => {
    const key = `${base.uuid}|${parts.map((p, i) => `${p[1]}${colors[i] || ''}`).join()}`;
    let m = dyed.get(key);
    if (m) return m;
    const four = make => Array.from({ length: 4 }, (_, i) => make(parts[i], colors[i])), tone = hex => new THREE.Color(hex), top = c => Math.max(c.r, c.g, c.b);
    const dye = {
        uDyeFrom: { value: four(p => { const c = tone(p?.[1] || '#ffffff'); return new THREE.Vector3(c.r, c.g, c.b).divideScalar(top(c)); }) },
        uDyeTo: { value: four((p, c) => { const t = tone(c || '#ffffff'); return new THREE.Vector3(t.r, t.g, t.b); }) },
        uDyeHow: { value: four((p, c) => new THREE.Vector4(p && c ? 1 : 0, p ? p[2] || 0.18 : 0, p ? top(tone(p[1])) : 1, p?.[3] ? 1 : 0)) }
    };
    m = paintedMaterial(base.map, { name: base.name, snow: 0, dye });
    if (base.emissiveMap) { m.emissiveMap = base.emissiveMap; m.emissive = base.emissive.clone(); m.emissiveIntensity = glow; glasses.add(m); }
    dyed.set(key, m);
    if (dyed.size > 90) { const [old, gone] = dyed.entries().next().value; dyed.delete(old); glasses.delete(gone); gone.dispose(); } // cor livre: muitas tentativas
    return m;
};
const glasses = new Set();
let glow = 0; // quem chega depois (os móveis, ao entrar em casa) já acende
export const setWorldLights = night => { glow = night ? 1.5 : 0; glasses.forEach(m => { m.emissiveIntensity = glow; }); };
