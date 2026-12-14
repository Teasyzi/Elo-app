// Recanto do Elo · fogo e fumaça desenhados no estilo do mapa: uma folha de chama que olha para a câmera e bolinhas de fumaça.

import * as THREE from 'three';

const NOISE = `
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

const flameMaterial = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying float vSeed;
        void main() {
            vUv = uv;
            vec3 at = modelMatrix[3].xyz; float size = length(modelMatrix[0].xyz); vSeed = at.x * 0.37 + at.z * 0.19;
            vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), cameraPosition - at));
            gl_Position = projectionMatrix * viewMatrix * vec4(at + (side * position.x + vec3(0.0, position.y, 0.0)) * size, 1.0);
        }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vSeed; ${NOISE}
        void main() {
            float t = uTime, y = vUv.y * 1.12, x = (vUv.x - 0.5) * 2.0;
            x += (noise(vec2(x * 1.6 + vSeed, y * 2.6 - t * 2.1)) - 0.5) * 0.85 * y + sin(t * 2.7 + vSeed) * 0.05 * y;
            float wide = 0.66 * sqrt(clamp(y * 5.0, 0.0, 1.0)) * pow(max(0.0, 1.0 - y), 0.72) * (0.62 + 0.62 * noise(vec2(x * 3.2 + vSeed, y * 3.6 - t * 3.0)));
            float d = wide - abs(x), low = 0.42 - y;
            vec3 color = mix(vec3(0.86, 0.13, 0.03), vec3(1.0, 0.36, 0.04), smoothstep(0.05, 0.09, d + low * 0.06));
            color = mix(color, vec3(1.0, 0.68, 0.1), smoothstep(0.17, 0.21, d + low * 0.16));
            color = mix(color, vec3(1.0, 0.94, 0.56), smoothstep(0.31, 0.35, d + low * 0.26));
            float alpha = smoothstep(0.0, 0.035, d);
            for (int i = 0; i < 5; i++) { // fagulhas
                float k = float(i), up = fract(t * (0.32 + 0.05 * k) + k * 0.21 + vSeed);
                vec2 at = vec2(0.5 + 0.26 * sin(k * 2.4 + up * 4.0), 0.3 + up * 0.7);
                float spark = smoothstep(0.014, 0.006, length((vUv - at) * vec2(0.72, 1.0))) * (1.0 - up);
                color = mix(color, vec3(1.0, 0.72, 0.25), spark); alpha = max(alpha, spark);
            }
            gl_FragColor = vec4(color, alpha);
            if (alpha < 0.02) discard;
            #include <colorspace_fragment>
        }`
});

// spots: [{ x, y, z, scale }] no grupo. A chama tem 1,3 m de largura por 1,8 m de altura na escala 1.
export function createFlames(group, spots) {
    const material = flameMaterial(), geometry = new THREE.PlaneGeometry(1.3, 1.8).translate(0, 0.9, 0);
    spots.forEach(({ x, y = 0, z, scale = 1 }) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z); mesh.scale.setScalar(scale);
        mesh.userData.glass = true; mesh.frustumCulled = false; mesh.renderOrder = 3;
        group.add(mesh);
    });
    return { update: seconds => { material.uniforms.uTime.value = seconds % 1000; }, dispose: () => { material.dispose(); geometry.dispose(); } };
}

// Fumaça das chaminés: todas as bolinhas num desenho só.
export function createSmoke(group, spots, puffs = 10) {
    const position = [], phase = [];
    spots.forEach(([x, y, z], k) => { for (let i = 0; i < puffs; i++) { position.push(x, y, z); phase.push(i / puffs + k * 0.13); } });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); geometry.setAttribute('phase', new THREE.Float32BufferAttribute(phase, 1));
    const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uHeight: { value: 720 } },
        vertexShader: `attribute float phase; uniform float uTime, uNight, uHeight; varying float vAlpha;
            void main() {
                float t = fract(uTime * 0.13 + phase); vec3 p = position + vec3(sin(t * 5.0 + phase * 40.0) * 0.16 * t + t * t * 0.8, t * 2.4, -t * 0.3);
                vec4 at = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * at;
                gl_PointSize = (0.3 + t * 1.0) * projectionMatrix[1][1] * uHeight * 0.5 / max(0.5, -at.z);
                vAlpha = pow(max(0.0, sin(min(1.0, t * 1.15 + 0.06) * 3.1416)), 0.8) * mix(0.5, 0.18, uNight) * smoothstep(62.0, 30.0, -at.z);
            }`,
        fragmentShader: `varying float vAlpha;
            void main() {
                gl_FragColor = vec4(vec3(0.93, 0.92, 0.95), vAlpha * smoothstep(1.0, 0.25, length(gl_PointCoord - 0.5) * 2.0));
                #include <colorspace_fragment>
            }`
    });
    const cloud = new THREE.Points(geometry, material);
    cloud.frustumCulled = false; cloud.renderOrder = 4;
    const size = new THREE.Vector2();
    cloud.onBeforeRender = renderer => { material.uniforms.uHeight.value = renderer.getDrawingBufferSize(size).y; };
    group.add(cloud);
    return { update: (seconds, night) => { material.uniforms.uTime.value = seconds % 1000; material.uniforms.uNight.value = night ? 1 : 0; }, dispose: () => { geometry.dispose(); material.dispose(); } };
}

// Respingos pequenos do trabalho dos moradores (faísca da bigorna, água do regador, poeira da vassoura): todos num desenho só.
// emit(tipo, x, y, z, vx, vz), em coordenadas do grupo; vx e vz dão o rumo.
const SPRAY = {
    spark: { colors: ['#fff3b0', '#ffc247', '#ff8a2a'], size: 0.034, life: 0.5, up: [0.5, 2.1], wide: 1.9, fall: 8 },
    water: { colors: ['#d7f2ff', '#9bdcfa', '#6cc4f0'], size: 0.04, life: 0.4, up: [-0.1, 0.35], wide: 0.35, fall: 4.5 },
    dust: { colors: ['#d8c6a4', '#c7b28c'], size: 0.15, life: 0.8, up: [0.25, 0.6], wide: 0.8, fall: 0.8, alpha: 0.5 }
};
export function createSpray(group, max = 120) {
    const geometry = new THREE.BufferGeometry(), color = new THREE.Color(), drops = Array.from({ length: max }, () => ({ left: 0 }));
    const at = new THREE.Float32BufferAttribute(new Float32Array(max * 3), 3), tint = new THREE.Float32BufferAttribute(new Float32Array(max * 4), 4), big = new THREE.Float32BufferAttribute(new Float32Array(max), 1);
    geometry.setAttribute('position', at).setAttribute('tint', tint).setAttribute('big', big);
    const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uHeight: { value: 720 } },
        vertexShader: `attribute vec4 tint; attribute float big; uniform float uHeight; varying vec4 vTint;
            void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = big * projectionMatrix[1][1] * uHeight * 0.5 / max(0.5, -p.z); vTint = tint; }`,
        fragmentShader: `varying vec4 vTint;
            void main() {
                gl_FragColor = vec4(vTint.rgb, vTint.a * smoothstep(1.0, 0.55, length(gl_PointCoord - 0.5) * 2.0));
                #include <colorspace_fragment>
            }`
    });
    const points = new THREE.Points(geometry, material), size = new THREE.Vector2();
    points.frustumCulled = false; points.renderOrder = 4; points.visible = false;
    points.onBeforeRender = renderer => { material.uniforms.uHeight.value = renderer.getDrawingBufferSize(size).y; };
    group.add(points);
    let next = 0;
    return {
        emit(kind, x, y, z, vx = 0, vz = 0) {
            const k = SPRAY[kind], i = next, d = drops[i], a = Math.random() * 6.28, v = Math.random() * k.wide; next = (next + 1) % max;
            Object.assign(d, { k, life: k.life * (0.7 + Math.random() * 0.6), vx: vx + Math.sin(a) * v, vz: vz + Math.cos(a) * v, vy: k.up[0] + Math.random() * (k.up[1] - k.up[0]) }); d.left = d.life;
            at.setXYZ(i, x, y, z); color.set(k.colors[i % k.colors.length]); tint.setXYZW(i, color.r, color.g, color.b, k.alpha || 1); big.setX(i, k.size * (0.7 + Math.random() * 0.6));
            points.visible = true;
        },
        update(dt) {
            if (!points.visible) return;
            let alive = 0;
            drops.forEach((d, i) => {
                if (d.left <= 0) return;
                d.left -= dt; d.vy -= d.k.fall * dt;
                at.setXYZ(i, at.getX(i) + d.vx * dt, Math.max(0.02, at.getY(i) + d.vy * dt), at.getZ(i) + d.vz * dt);
                tint.setW(i, d.left > 0 ? (d.k.alpha || 1) * Math.min(1, d.left / d.life * 1.6) : 0);
                if (d.left > 0) alive++;
            });
            at.needsUpdate = tint.needsUpdate = big.needsUpdate = true; points.visible = alive > 0;
        },
        dispose: () => { geometry.dispose(); material.dispose(); }
    };
}
