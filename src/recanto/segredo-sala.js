// O segredo do Recanto: a sala embaixo da árvore. Um fio aceso para cada casal que passou por ali, um fio cortado e a tesoura.
import * as THREE from 'three';
import { V, clamp, color, dice, glow, melt, mesh, paint, surface, tube } from './segredo-pecas.js';

const WIDE = 5.4, TALL = 6.4, CUT = { x: 0.95, z: -0.95 };
const CORDS = [[-3.6, -1.6], [-2.9, -2.9], [-2.0, -2.2], [-1.4, -3.7], [-0.6, -3.0], [0.4, -4.0], [1.0, -3.0], [1.9, -3.7], [2.6, -2.4], [3.4, -2.8], [3.9, -1.4], [-4.1, -0.3], [-3.0, -0.5]];
const LIGHTS = [26, 14, 16], CLOSE = [26, 5, 7]; // de perto, a luz baixa para a lâmina não estourar

const scissors = () => {
    const group = new THREE.Group(), steel = new THREE.MeshLambertMaterial({ color: '#8d95a8' }), grip = new THREE.MeshLambertMaterial({ color: '#23252e' });
    [-1, 1].forEach(s => {
        const half = new THREE.Group(), blade = new THREE.Shape(); half.rotation.y = s * 0.3;
        blade.moveTo(-0.03, 0); blade.lineTo(0.035, 0); blade.lineTo(0.012, 0.42); blade.closePath();
        half.add(mesh(new THREE.ExtrudeGeometry(blade, { depth: 0.018, bevelEnabled: false }).rotateX(-Math.PI / 2), steel),
            mesh(new THREE.TorusGeometry(0.09, 0.024, 10, 28).rotateX(Math.PI / 2), grip, { at: [s * -0.045, 0.01, 0.2] }),
            mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.14, 8).rotateX(Math.PI / 2), grip, { at: [s * -0.012, 0.01, 0.07] }));
        group.add(half);
    });
    group.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 14), new THREE.MeshLambertMaterial({ color: '#e0ac45' }), { at: [0, 0.015, 0] }));
    melt(group);
    // A marca de quem fez: um martelo.
    const map = paint(128, 128, g => { g.strokeStyle = g.fillStyle = '#2b2f3a'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.translate(64, 64); g.rotate(-0.6); g.fillRect(-7, -14, 14, 52); g.fillRect(-30, -34, 60, 24); });
    group.add(mesh(new THREE.PlaneGeometry(0.066, 0.066).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }), { at: [-0.035, 0.0215, -0.1], turn: [0, 0.3, 0] }));
    return group;
};

export function createRoom() {
    const group = new THREE.Group(), fixed = new THREE.Group(), rnd = dice(31), clay = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const dark = color('#2c1820'), mid = color('#6d4238'), light = color('#8a5544');
    fixed.add(new THREE.Mesh(surface(180, 40, (u, v) => {
        const a = u * Math.PI * 2, y = v * TALL, w = Math.sin(a * 17 + Math.sin(y * 0.9 + a * 3) * 1.6), r = WIDE * (1 - 0.96 * Math.max(0, v - 0.55) ** 1.6) + 0.16 * w + 0.08 * Math.sin(a * 41 + y);
        return [V(Math.sin(a) * r, y, Math.cos(a) * r), dark.clone().lerp(mid, 0.5 + 0.5 * w).multiplyScalar(1 - 0.72 * v)];
    }), clay));
    fixed.add(new THREE.Mesh(surface(90, 26, (u, v) => {
        const a = u * Math.PI * 2, r = v * WIDE * 1.12;
        return [V(Math.sin(a) * r, 0.05 * Math.sin(r * 5 + a * 3) * v, Math.cos(a) * r), mid.clone().lerp(light, 0.5 + 0.5 * Math.sin(r * 8 + Math.sin(a * 5))).multiplyScalar(1.15 - 0.55 * v)];
    }), clay));
    const roots = ['#7d4c3c', '#6a3d33', '#90604a'].map(c => new THREE.MeshLambertMaterial({ color: c }));
    for (let i = 0; i < 17; i++) {
        const a = i / 17 * Math.PI * 2 + rnd() * 0.2, r = WIDE * 0.93, at = (k, y, turn) => V(Math.sin(a + turn) * r * k, y, Math.cos(a + turn) * r * k);
        if (Math.cos(a) > 0.72) continue; // a frente fica livre para a câmera
        fixed.add(mesh(tube([at(0.5, 6.3, 0), at(0.86, 4.6, 0.05), at(0.98, 2.6, 0.12 * Math.sin(i)), at(0.93, 0.9, 0.05), at(0.76, 0.02, -0.08 * Math.cos(i * 2)), at(0.55 + rnd() * 0.1, -0.08, 0.05)], 0.12 + rnd() * 0.15, 50, 10), roots[i % 3]));
    }
    // Um fio aceso para cada casal.
    const cord = new THREE.MeshBasicMaterial({ color: '#b52a4a' }), alive = new THREE.MeshBasicMaterial({ color: '#ff3b62' }), bell = new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), sparks = [];
    CORDS.forEach(([x, z], i) => {
        const y = 1.5 + rnd() * 2.1, spark = glow(0.95, '#ffd0a0', 0.75);
        fixed.add(mesh(tube([V(x + 0.1, 6.2, z * 0.8), V(x, y, z), V(x + 0.05 * Math.sin(i), 0.02, z)], 0.016, 24, 6), cord), mesh(new THREE.SphereGeometry(0.075, 14, 12), bell, { at: [x, y, z] }));
        spark.position.set(x, y, z); group.add(spark); sparks.push(spark);
    });
    // O fio cortado, no meio, e embaixo dele o toco com a tesoura.
    const { x: X, z: Z } = CUT, end = V(X + 0.07, 2.3, Z + 0.04);
    fixed.add(mesh(tube([V(X - 0.2, 6.3, Z - 0.3), V(X - 0.04, 4.2, Z - 0.05), V(X, 2.75, Z), end], 0.045, 40, 10), alive));
    [[-0.06, -0.15], [0.03, -0.2], [0.11, -0.13]].forEach(([x, y]) => fixed.add(mesh(tube([end, V(end.x + x * 0.6, end.y + y * 0.5, Z + 0.05), V(end.x + x, end.y + y, Z + 0.07)], 0.014, 8, 6), alive)));
    const wound = glow(1.3, '#ff7a90', 0.55); wound.position.set(X + 0.07, 2.2, Z + 0.1); group.add(wound);
    const stump = [X + 0.05, 0, Z + 0.1], put = (geometry, material, y, size) => fixed.add(mesh(geometry, material, { at: [stump[0], y, stump[2]], size }));
    put(new THREE.CylinderGeometry(0.5, 0.62, 0.62, 28), roots[0], 0.31);
    put(new THREE.CylinderGeometry(0.47, 0.49, 0.04, 28), new THREE.MeshLambertMaterial({ color: '#d9a878' }), 0.64);
    [1, 0.5].forEach(s => put(new THREE.TorusGeometry(0.26, 0.012, 6, 40).rotateX(Math.PI / 2), roots[2], 0.66, [s, 1, s]));
    group.add(melt(fixed));
    const tool = scissors(); tool.position.set(stump[0], 0.69, stump[2] + 0.05); tool.rotation.y = 0.75; tool.scale.setScalar(1.15); group.add(tool);

    const lights = [['#ffb27a', 14, 1.7, [-1.6, 3.4, -1.2]], ['#ff6f8c', 9, 1.8, [X + 0.3, 2.3, Z + 0.9]], ['#ffd3a8', 12, 1.8, [0.4, 3, 3.4]]].map(([tint, far, decay, at], i) => {
        const l = new THREE.PointLight(tint, LIGHTS[i], far, decay); l.position.set(...at); group.add(l);
        return l;
    });
    let near = false;
    return {
        group, lights,
        // Onde ficam os pontos de tocar, dentro da sala.
        points: { threads: [-1.4, 2.7, -3], cut: [end.x, 2.2, end.z], scissors: [stump[0], 0.75, stump[2]] },
        look(what) { near = what === 'scissors'; lights.forEach((l, i) => { l.intensity = (near ? CLOSE : LIGHTS)[i]; }); },
        update(time) {
            sparks.forEach((s, i) => { s.material.opacity = 0.62 + 0.18 * Math.sin(time * 1.6 + i * 1.9); });
            wound.material.opacity = clamp(0.4 + 0.22 * Math.sin(time * 2.6));
        }
    };
}
