// Recanto do Elo · água do lago: rasa e clara na beira, funda no meio, com brilhos que andam e espuma.
// Segue a luz do dia (material Lambert) e a estação: no inverno vira gelo claro.

import * as THREE from 'three';
import { snowLevel } from './painted.js';

export const createWater = ({ x, z, rx, rz }) => {
    const uniforms = { uTime: { value: 0 }, uHalf: { value: new THREE.Vector2(rx, rz) }, uSnow: snowLevel, uNight: { value: 0 } };
    const material = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, depthWrite: false });
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vPool;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position.xz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
            varying vec2 vPool; uniform float uTime, uSnow, uNight; uniform vec2 uHalf;
            // Rede de luz no fundo: o claro entre células que se mexem.
            vec2 eloCell(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
            float eloWeb(vec2 p, float t) {
                vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0;
                for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
                    vec2 g = vec2(float(x), float(y)), o = eloCell(i + g);
                    float d = length(g + 0.5 + 0.38 * sin(t + 6.2831 * o) - f);
                    if (d < a) { b = a; a = d; } else if (d < b) b = d;
                }
                return 1.0 - smoothstep(0.0, 0.16, b - a);
            }`).replace('#include <map_fragment>', `
            float eloAng = atan(vPool.y * uHalf.x, vPool.x * uHalf.y), eloRad = length(vPool / uHalf);
            float eloEdge = 1.0 + 0.035 * sin(eloAng * 3.0 + 0.7) + 0.022 * sin(eloAng * 7.0 + 2.1) + 0.012 * sin(eloAng * 13.0);
            float eloIn = (eloEdge - eloRad) * min(uHalf.x, uHalf.y); // metros até a beira
            if (eloIn < 0.0) discard;
            float eloDeep = smoothstep(0.1, 1.5, eloIn), eloT = uTime * 0.7 * (1.0 - uSnow);
            vec2 eloBend = vPool + 0.12 * vec2(sin(vPool.y * 2.3 + eloT), cos(vPool.x * 2.1 - eloT));
            float eloLines = eloWeb(eloBend * 1.35, eloT) * (0.55 + 0.45 * sin(vPool.x * 0.8 + vPool.y * 1.1 + uTime * 0.2));
            vec3 eloWater = mix(vec3(0.3, 0.74, 0.72), vec3(0.04, 0.3, 0.5), eloDeep);
            eloWater += vec3(0.42, 0.62, 0.6) * max(eloLines, 0.0) * mix(0.5, 0.26, eloDeep);
            eloWater = mix(eloWater, vec3(0.5, 0.8, 0.92), 0.3 * smoothstep(0.35, 0.95, sin(vPool.x * 0.7 + vPool.y * 1.9 + uTime * 0.22 + sin(vPool.x * 1.7)) ) * eloDeep);
            float eloFoam = eloIn + 0.03 * sin(eloAng * 22.0 + uTime * 0.9) + 0.025 * sin(eloAng * 37.0 - uTime * 0.7);
            float eloRing = 1.0 - smoothstep(0.07, 0.11, eloFoam) + 0.45 * (1.0 - smoothstep(0.0, 0.035, abs(eloFoam - 0.26 - 0.05 * sin(uTime * 0.8))));
            eloWater = mix(eloWater, vec3(0.92, 0.98, 0.97), clamp(eloRing, 0.0, 1.0) * 0.75);
            vec3 eloIce = mix(vec3(0.84, 0.93, 0.98), vec3(0.45, 0.7, 0.84), eloDeep * 0.85) + 0.2 * max(eloLines, 0.0);
            diffuseColor = vec4(mix(eloWater, eloIce, uSnow), mix(smoothstep(0.0, 0.07, eloIn) * mix(0.72, 0.97, eloDeep), 1.0, uSnow));`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance += vec3(0.1, 0.2, 0.34) * uNight * (0.25 + 0.75 * max(eloLines, 0.0)) * eloDeep;`);
    };
    material.customProgramCacheKey = () => 'elo-water';
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(rx * 2.2, rz * 2.2).rotateX(-Math.PI / 2), material);
    mesh.position.set(x, 0.035, z);
    mesh.userData.glass = true; // não projeta sombra
    mesh.renderOrder = -1;      // antes dos outros transparentes (letras, brilhos, sombra do boneco)
    return { mesh, dispose: () => { mesh.geometry.dispose(); material.dispose(); }, update: (time, night) => { uniforms.uTime.value = time; uniforms.uNight.value = night ? 1 : 0; } };
};
