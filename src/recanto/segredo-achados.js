// O segredo do Recanto: o que aparece na fazenda na surpresa do dia. A galinha fujona é o modelo do galinheiro (animals.glb).
import * as THREE from 'three';
import { color, glow, melt, mesh, mix } from './segredo-pecas.js';

export function createBottle() {
    const group = new THREE.Group(), outline = [[0, 0], [0.13, 0], [0.15, 0.03], [0.15, 0.36], [0.12, 0.45], [0.055, 0.52], [0.05, 0.64], [0.065, 0.65], [0.065, 0.68], [0.048, 0.68]].map(p => new THREE.Vector2(...p));
    const glass = new THREE.MeshPhongMaterial({ color: '#9fe6cf', transparent: true, opacity: 0.45, shininess: 120, specular: '#ffffff', side: THREE.DoubleSide, depthWrite: false });
    group.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 20), new THREE.MeshLambertMaterial({ color: '#fff3d6' }), { at: [0, 0.2, 0] }),
        mesh(new THREE.TorusGeometry(0.078, 0.013, 8, 26).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e11d48' }), { at: [0, 0.2, 0] }),
        mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.12, 14), new THREE.MeshLambertMaterial({ color: '#b98052' }), { at: [0, 0.7, 0] }),
        mesh(new THREE.LatheGeometry(outline, 32), glass));
    group.scale.setScalar(1.5);
    return { group, update(time) { group.position.y = 0.05 + 0.035 * Math.sin(time * 1.7); group.rotation.set(0.2 + 0.06 * Math.sin(time * 1.3), 0.5, -1.1 + 0.05 * Math.sin(time * 1.9)); } };
}

export const starShape = (size = 1) => {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = (i % 2 ? 0.16 : 0.34) * size; shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: 0.1 * size, bevelEnabled: true, bevelSize: 0.05 * size, bevelThickness: 0.05 * size, bevelSegments: 4 }).translate(0, 0, -0.05 * size);
};

// Cai na terra, abre um buraco e fica quente até alguém molhar: cool(0 a 1). A claridade no chão é pintada: uma luz de verdade
// que aparece no meio do jogo faz o aparelho refazer todos os materiais, e a tela trava.
export function createStar() {
    const group = new THREE.Group(), hole = new THREE.Group(), gold = new THREE.MeshLambertMaterial({ color: '#ffe27a', emissive: '#ffb52e', emissiveIntensity: 0.55 });
    hole.add(mesh(new THREE.CircleGeometry(0.62, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#7a5233' }), { at: [0, 0.012, 0] }),
        mesh(new THREE.TorusGeometry(0.62, 0.09, 10, 40).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8d6140' }), { at: [0, 0.01, 0], size: [1, 0.6, 1] }));
    const star = mesh(starShape(), gold, { at: [0, 0.34, 0], turn: [-0.35, 0.2, 0.28] }); star.castShadow = true;
    const wide = glow(3.2, '#ffc861', 0.42), core = glow(0.9, '#fff2c0', 0.3);
    const pool = mesh(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: wide.material.map, color: '#ffb84a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), { at: [0, 0.05, 0] });
    wide.position.y = core.position.y = 0.4;
    const sparks = Array.from({ length: 6 }, (_, i) => { const s = glow(0.28 + (i % 3) * 0.1, '#fff0b0', 0.95); group.add(s); return s; });
    group.add(melt(hole, { cast: false }), star, pool, wide, core);
    const hot = color('#ffb52e'), cold = color('#6f8fff');
    let heat = 1;
    return {
        group, pool, star,
        cool(k) { heat = 1 - k; gold.emissive.copy(cold).lerp(hot, heat); gold.emissiveIntensity = mix(0.3, 0.85, heat); pool.material.opacity = mix(0.15, 0.55, heat); wide.material.opacity = mix(0.14, 0.42, heat); core.material.opacity = mix(0.12, 0.3, heat); },
        update(time) {
            star.position.y = 0.34 + 0.02 * Math.sin(time * 2);
            sparks.forEach((s, i) => { const k = (time * (0.25 + i * 0.03) + i * 0.17) % 1; s.position.set(Math.sin(i * 2.4 + time * 0.4) * (0.3 + i * 0.08), 0.4 + k * 1.7, Math.cos(i * 1.7) * 0.4); s.material.opacity = heat * 0.9 * Math.sin(k * Math.PI); });
        }
    };
}
