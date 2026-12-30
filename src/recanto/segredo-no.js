// O segredo do Recanto: o Nó, um novelo do fio vermelho que mora na árvore e arrasta a ponta cortada atrás de si.
import * as THREE from 'three';
import { V, color, melt, mesh, tube } from './segredo-pecas.js';

const R = 0.3, YARN = ['#e11d48', '#c9143c', '#f03a61', '#b80f34'];

export function createNo() {
    const group = new THREE.Group(), body = new THREE.Group(), face = new THREE.Group(), open = new THREE.Group(), shut = new THREE.Group();
    body.position.y = R + 0.05; group.add(body);
    // Um material só para o fio: cada volta leva a sua cor nos pontos.
    const yarn = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#e11d48', emissiveIntensity: 0.1 });
    const dyed = (geometry, tint) => { const c = color(tint), n = geometry.attributes.position.count, list = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(list, i * 3); geometry.setAttribute('color', new THREE.BufferAttribute(list, 3)); return geometry; };
    const wool = new THREE.Group(), still = new THREE.Group();
    wool.add(mesh(dyed(new THREE.SphereGeometry(R * 0.96, 32, 24), YARN[3]), yarn));
    [[V(0.15, 1, 0.1), 0.97, 0.98, 0], [V(1, 0.35, -0.5), 0.985, 0.6, 2], [V(-0.75, 0.5, 0.85), 1, 0.42, 0], [V(0.6, 0.75, 0.75), 1.015, 0.26, 2]].forEach(([axis, out, wide, tone]) => {
        axis.normalize();
        for (let h = -wide; h <= wide + 0.001; h += 0.105) {
            const ring = mesh(dyed(new THREE.TorusGeometry(Math.sqrt(Math.max(0.0001, 1 - h * h)) * R * out, 0.0165, 6, 48), YARN[(tone + (Math.round(h * 100) % 2 ? 1 : 0)) % 4]), yarn);
            ring.quaternion.setFromUnitVectors(V(0, 0, 1), axis); ring.position.copy(axis).multiplyScalar(h * R * out);
            wool.add(ring);
        }
    });
    [-1, 1].forEach(s => {
        wool.add(mesh(dyed(tube([V(s * 0.27, 0, 0.1), V(s * 0.38, 0.03, 0.17), V(s * 0.42, 0.14, 0.19)], 0.026, 14), YARN[0]), yarn), mesh(dyed(new THREE.SphereGeometry(0.043, 14, 12), YARN[2]), yarn, { at: [s * 0.42, 0.15, 0.19] }));
        still.add(mesh(dyed(new THREE.SphereGeometry(0.075, 18, 14), YARN[3]), yarn, { at: [s * 0.12, 0.045, 0.06], size: [1, 0.65, 1.35] }));
    });
    wool.add(mesh(dyed(new THREE.SphereGeometry(0.1, 16, 12), '#ff8fa9'), yarn, { at: [0.04, R + 0.07, -0.02], turn: [-0.5, 0.5, 0.2], size: [0.55, 0.12, 1.1] }), mesh(dyed(new THREE.CylinderGeometry(0.01, 0.014, 0.1, 8), '#7a4a32'), yarn, { at: [0, R + 0.03, 0] }));
    // A ponta cortada: três fiapos.
    const tail = [V(0, 0.2, -0.27), V(0.05, 0.05, -0.45), V(0.25, 0.025, -0.62), V(0.5, 0.025, -0.52), V(0.72, 0.03, -0.3), V(0.86, 0.035, -0.02)], tip = tail.at(-1);
    still.add(mesh(dyed(tube(tail, 0.024, 60), YARN[0]), yarn));
    [[0.08, 0.05, 0.1], [0.02, 0.09, 0.13], [-0.06, 0.03, 0.12]].forEach(([x, y, z]) => still.add(mesh(dyed(tube([tip, tip.clone().add(V(x * 0.4, y * 0.7, z * 0.5)), tip.clone().add(V(x, y, z))], 0.009, 8, 6), YARN[2]), yarn)));
    // Rosto: os olhos abertos dão lugar a dois risquinhos quando ele pisca.
    const black = new THREE.MeshBasicMaterial({ color: '#22070f' }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), rosy = new THREE.MeshBasicMaterial({ color: '#ff9db0', transparent: true, opacity: 0.85 });
    const always = new THREE.Group();
    [-1, 1].forEach(s => {
        open.add(mesh(new THREE.SphereGeometry(0.088, 24, 18), white, { at: [s * 0.115, 0.055, R - 0.025], size: [0.9, 1.12, 0.42] }),
            mesh(new THREE.SphereGeometry(0.056, 22, 16), black, { at: [s * 0.108, 0.05, R + 0.008], size: [0.95, 1.2, 0.4] }),
            mesh(new THREE.SphereGeometry(0.019, 12, 10), white, { at: [s * 0.108 + 0.02, 0.085, R + 0.03] }));
        shut.add(mesh(tube([V(s * 0.11 - 0.055, 0.045, R + 0.01), V(s * 0.11, 0.068, R + 0.022), V(s * 0.11 + 0.055, 0.045, R + 0.01)], 0.011, 10, 6), black));
        always.add(mesh(new THREE.CircleGeometry(0.036, 20), rosy, { at: [s * 0.205, -0.045, R + 0.005], turn: [0, s * 0.72, 0] }));
    });
    always.add(mesh(tube([V(-0.05, -0.05, R + 0.03), V(0, -0.082, R + 0.036), V(0.05, -0.05, R + 0.03)], 0.0105, 14), black));
    [open, shut, always].forEach(part => { melt(part, { cast: false, receive: false }); face.add(part); });
    shut.visible = false;
    body.add(melt(wool), face); group.add(melt(still));

    let next = 2, closed = 0;
    const no = {
        group, body,
        blink(on) { open.visible = !on; shut.visible = on; },
        // Respira, pisca e dá uns pulinhos quando está falando ou contente (joy de 0 a 1).
        update(dt, time, joy = 0) {
            const beat = Math.sin(time * (2.4 + joy * 5));
            body.scale.set(1 - 0.018 * beat, 1 + 0.025 * beat, 1 - 0.018 * beat);
            body.position.y = R + 0.05 + joy * 0.07 * Math.abs(beat); body.rotation.z = joy * 0.05 * Math.sin(time * 3.7);
            if (closed > 0) { closed -= dt; if (closed <= 0) no.blink(false); } else if ((next -= dt) < 0) { next = 1.8 + (time * 7.3 % 1) * 3; closed = 0.13; no.blink(true); }
        }
    };
    return no;
}
