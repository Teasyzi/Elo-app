// Recanto do Elo · portal do aka-ito (bloco D1).
// Anel com o fio vermelho do destino enrolado e um laço em cima, vórtice girando por dentro,
// corações e brilhos subindo. Apagado (cinza) quando não há fazenda do outro lado.
// O fio que puxa o personagem até o portal (transição) também mora aqui: pullThread().

import * as THREE from 'three';

const RED = new THREE.Color('#e11d48');

// Vórtice: espiral rosa/vermelha que gira (shader simples, barato).
const vortexMaterial = () => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uOn: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
        varying vec2 vUv; uniform float uTime; uniform float uOn;
        void main() {
            vec2 p = vUv - 0.5;
            float r = length(p) * 2.0;
            if (r > 1.0) discard;
            float a = atan(p.y, p.x);
            float swirl = sin(a * 3.0 + r * 9.0 - uTime * 2.6) * 0.5 + 0.5;
            float glow = smoothstep(1.0, 0.0, r);
            vec3 deep = vec3(0.55, 0.05, 0.22);
            vec3 pink = vec3(1.0, 0.62, 0.80);
            vec3 col = mix(deep, pink, swirl * 0.7 + glow * 0.5);
            col += vec3(1.0, 0.9, 0.95) * pow(glow, 3.0) * 0.8;
            vec3 grey = vec3(dot(col, vec3(0.33)));
            col = mix(grey * 0.7, col, uOn);
            float alpha = (0.55 + 0.4 * glow) * smoothstep(1.0, 0.92, r);
            gl_FragColor = vec4(col, alpha * mix(0.5, 1.0, uOn));
        }`
});

export const heartShape = () => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.1, -0.35, -0.5, -0.1, -0.5, 0.15);
    s.bezierCurveTo(-0.5, 0.42, -0.2, 0.55, 0, 0.32);
    s.bezierCurveTo(0.2, 0.55, 0.5, 0.42, 0.5, 0.15);
    s.bezierCurveTo(0.5, -0.1, 0.1, -0.35, 0, -0.5);
    return s;
};

export function createPortal({ scene, lambert, x, z, staticMeshes }) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    scene.add(group);
    const R = 0.95, CY = 1.25;

    // Base de pedra com degrau.
    const stone = lambert('#cbd5e1');
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.18, 24), stone);
    base.position.y = 0.09;
    const step = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.12, 24), lambert('#e2e8f0'));
    step.position.y = 0.24;
    group.add(base, step);
    staticMeshes?.push(base, step);

    // Anel de madeira clara (moldura) sobre dois pés.
    const frameMat = new THREE.MeshLambertMaterial({ color: '#fde2e4' });
    const frame = new THREE.Mesh(new THREE.TorusGeometry(R, 0.075, 12, 48), frameMat);
    frame.position.y = CY;
    group.add(frame);
    [-1, 1].forEach(s => {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.5, 8), frameMat);
        foot.position.set(s * 0.55, 0.45, 0);
        foot.rotation.z = s * 0.35;
        group.add(foot);
    });

    // Fio vermelho enrolado no anel (hélice em volta do toro).
    const threadMat = new THREE.MeshLambertMaterial({ color: RED, emissive: '#9f1239', emissiveIntensity: 0.7 });
    const turns = 22;
    const helix = new THREE.Curve();
    helix.getPoint = t => {
        const a = t * Math.PI * 2, b = t * Math.PI * 2 * turns;
        const rr = R + Math.cos(b) * 0.1;
        return new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, Math.sin(b) * 0.1);
    };
    const thread = new THREE.Mesh(new THREE.TubeGeometry(helix, 600, 0.022, 5, true), threadMat);
    thread.position.y = CY;
    group.add(thread);

    // Laço em cima (duas alças e as pontas caindo).
    const bow = new THREE.Group();
    bow.position.set(0, CY + R + 0.05, 0.06);
    [-1, 1].forEach(s => {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 8, 20), threadMat);
        loop.position.x = s * 0.15; loop.scale.set(1, 0.7, 1); loop.rotation.z = s * 0.3;
        bow.add(loop);
        const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.36, 6), threadMat);
        tail.position.set(s * 0.09, -0.2, 0); tail.rotation.z = s * 0.35;
        bow.add(tail);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), threadMat);
    bow.add(knot);
    group.add(bow);

    // Vórtice dos dois lados.
    const vortexMat = vortexMaterial();
    const vortex = new THREE.Mesh(new THREE.CircleGeometry(R - 0.04, 48), vortexMat);
    vortex.position.y = CY;
    group.add(vortex);

    // Corações e brilhos subindo de dentro do anel.
    const hearts = [];
    const heartGeo = new THREE.ShapeGeometry(heartShape());
    const heartMat = new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (let k = 0; k < 7; k++) {
        const h = new THREE.Mesh(heartGeo, heartMat.clone());
        h.userData.t = Math.random();
        h.userData.x = (Math.random() - 0.5) * 1.1;
        h.userData.speed = 0.18 + Math.random() * 0.15;
        group.add(h);
        hearts.push(h);
    }
    const light = new THREE.PointLight('#fb7185', 0, 5, 1.8);
    light.position.set(0, CY, 0.4);
    light.userData.keep = true;
    group.add(light);

    let on = true;
    const setActive = v => { on = !!v; };
    const update = (dt, time, night) => {
        vortexMat.uniforms.uTime.value = time;
        vortexMat.uniforms.uOn.value += ((on ? 1 : 0) - vortexMat.uniforms.uOn.value) * Math.min(1, dt * 3);
        const pulse = 0.5 + Math.sin(time * 2.2) * 0.5;
        threadMat.emissiveIntensity = on ? 0.5 + pulse * (night ? 0.9 : 0.5) : 0.1;
        threadMat.color.copy(RED).lerp(new THREE.Color('#94a3b8'), on ? 0 : 0.7);
        thread.rotation.z += dt * (on ? 0.25 : 0.05);
        bow.rotation.z = Math.sin(time * 1.6) * 0.06;
        bow.position.y = CY + R + 0.05 + Math.sin(time * 2) * 0.02;
        light.intensity = on ? (night ? 2.2 : 0.8) + pulse * 0.4 : 0;
        hearts.forEach(h => {
            h.visible = on;
            if (!on) return;
            const u = h.userData;
            u.t += dt * u.speed;
            if (u.t > 1) { u.t = 0; u.x = (Math.random() - 0.5) * 1.1; }
            h.position.set(u.x + Math.sin((u.t + u.x) * 9) * 0.08, CY - 0.6 + u.t * 2.1, 0.12);
            const s = 0.13 * Math.sin(Math.PI * Math.min(1, u.t * 1.4));
            h.scale.setScalar(Math.max(0.001, s));
            h.material.opacity = 1 - u.t;
        });
    };

    // Fio que sai da mão do personagem e vai até o centro do portal, esticando e puxando.
    const pullThread = ({ from, duration = 1.1, onPull, onDone }) => {
        const mat = new THREE.MeshBasicMaterial({ color: '#e11d48' });
        const target = new THREE.Vector3(x, CY, z);
        let mesh = null, t = 0;
        const build = (a, k) => {
            const mid = a.clone().lerp(target, 0.5);
            mid.y -= 0.55 * (1 - k); // sem tensão o fio cai; esticado fica reto
            mid.x += Math.sin(t * 20) * 0.08 * (1 - k);
            const curve = new THREE.QuadraticBezierCurve3(a, mid, target);
            if (mesh) { mesh.geometry.dispose(); scene.remove(mesh); }
            mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.03, 6, false), mat);
            scene.add(mesh);
        };
        return {
            step: dt => {
                t += dt;
                const k = Math.min(1, t / duration);
                const hand = from();
                build(hand, Math.min(1, k * 1.6));
                onPull?.(k, target);
                if (k >= 1) { if (mesh) { mesh.geometry.dispose(); scene.remove(mesh); mat.dispose(); } onDone?.(); return false; }
                return true;
            }
        };
    };

    return { group, update, setActive, pullThread, center: new THREE.Vector3(x, CY, z) };
}
