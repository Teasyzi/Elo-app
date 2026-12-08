// Recanto do Elo · cenário em volta da fazenda (mapa maior, Etapa 5):
// lago com píer e banco, cercado com galinheiro, pomar, celeiro aberto e postes que acendem à noite.
// Os lugares ficam reservados (nada de árvore aleatória em cima) e os caminhos ligam tudo à estrada.

import * as THREE from 'three';

export const WORLD_HALF = 23; // metade do lado andável (era 17)

const POND = { x: -15, z: 14, rx: 3.6, rz: 2.8 };
const PASTURE = { x0: -21, x1: -15.4, z0: 0.4, z1: 6 };
const ORCHARD = { x: 17.5, z: 16, cols: 3, rows: 3, gap: 2.8 };
const OPEN_BARN = { x: 19, z: -7 };
const LAMPS = [-19, -12.5, -3, 4.2, 15, 20.5].map(x => ({ x, z: -2.65 }));

// Caminhos novos (x, z, largura, profundidade) e o trecho que substitui a estrada principal.
export const MAIN_ROAD = [0, -1.6, WORLD_HALF * 2, 1.2];
export const SCENERY_PATHS = [
    [-13, 4.6, 1.2, 11.2],                       // estrada → lago
    [17.5, 5.5, 1.2, 14],                        // estrada → pomar
    [-14.2, 3.2, 2.4, 1.2]                       // porteira do cercado
];
export const SCENERY_RESERVED = [
    { x: POND.x, z: POND.z, r: 4.8 },
    { x: (PASTURE.x0 + PASTURE.x1) / 2, z: (PASTURE.z0 + PASTURE.z1) / 2, r: 4.2 },
    { x: ORCHARD.x, z: ORCHARD.z, r: 5.2 },
    { x: OPEN_BARN.x, z: OPEN_BARN.z, r: 3.2 },
    { x: -11.4, z: 13.6, r: 1.2 },
    ...LAMPS.map(l => ({ ...l, r: 0.6 }))
];

export function buildScenery({ scene, lambert, colliders, staticMeshes }) {
    const add = (mesh, x, y, z) => { mesh.position.set(x, y, z); scene.add(mesh); staticMeshes.push(mesh); return mesh; };
    const box = (w, h, d, color, x, y, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lambert(color)), x, y, z);

    // Lago: areia, água com brilho leve, vitórias-régias, píer e banco.
    const sand = add(new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), lambert('#e9d8a6')), POND.x, 0.012, POND.z);
    sand.scale.set(POND.rx + 0.7, 1, POND.rz + 0.7);
    const waterMat = new THREE.MeshLambertMaterial({ color: '#4fb6dd', emissive: '#0e4f6e', emissiveIntensity: 0.25 });
    const water = add(new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), waterMat), POND.x, 0.03, POND.z);
    water.scale.set(POND.rx, 1, POND.rz);
    const padMat = lambert('#5fae4f');
    [[-1.6, 0.8], [1.2, -1], [0.4, 1.4], [-0.6, -1.5], [2, 0.6]].forEach(([dx, dz], i) => {
        const pad = add(new THREE.Mesh(new THREE.CircleGeometry(0.28 + (i % 2) * 0.08, 10).rotateX(-Math.PI / 2), padMat), POND.x + dx, 0.045, POND.z + dz);
        pad.rotation.y = i;
    });
    const flower = add(new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), lambert('#f9a8d4')), POND.x - 1.6, 0.1, POND.z + 0.8);
    flower.scale.y = 0.6;
    // Elipse de colisão: alguns círculos ao longo do lago.
    for (let k = -2; k <= 2; k++) colliders.push({ type: 'circle', x: POND.x + k * POND.rx * 0.36, z: POND.z, r: POND.rz * (1 - Math.abs(k) * 0.16) });
    const wood = '#a8754a';
    box(2.4, 0.08, 0.9, wood, POND.x + POND.rx - 0.2, 0.1, POND.z - 0.3);                     // píer
    [[-0.9, -0.35], [-0.9, 0.35], [0.9, -0.35], [0.9, 0.35]].forEach(([dx, dz]) => box(0.1, 0.3, 0.1, '#7c4f2c', POND.x + POND.rx - 0.2 + dx, 0.0, POND.z - 0.3 + dz));
    box(1.4, 0.08, 0.45, wood, -11.4, 0.42, 13.6);                                             // banco
    box(1.4, 0.4, 0.08, wood, -11.4, 0.66, 13.85);
    [[-0.6, -0.15], [0.6, -0.15], [-0.6, 0.15], [0.6, 0.15]].forEach(([dx, dz]) => box(0.08, 0.42, 0.08, '#7c4f2c', -11.4 + dx, 0.21, 13.6 + dz));
    colliders.push({ type: 'box', minX: -12.15, maxX: -10.65, minZ: 13.35, maxZ: 13.95 });

    // Cercado (galinheiro entra com o modelo, em addModels).
    const fence = lambert('#c89a6a');
    const rail = (x0, z0, x1, z1) => {
        const len = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, horiz = z0 === z1;
        [0.25, 0.48].forEach(y => box(horiz ? len : 0.07, 0.07, horiz ? 0.07 : len, '#c89a6a', cx, y, cz));
        for (let t = 0; t <= len + 0.01; t += 1.2) add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), fence), horiz ? x0 + t : cx, 0.3, horiz ? cz : z0 + t);
        colliders.push(horiz ? { type: 'box', minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: cz - 0.08, maxZ: cz + 0.08 }
            : { type: 'box', minX: cx - 0.08, maxX: cx + 0.08, minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) });
    };
    const { x0, x1, z0, z1 } = PASTURE;
    rail(x0, z0, x1, z0); rail(x0, z1, x1, z1); rail(x0, z0, x0, z1);
    rail(x1, z0, x1, 2.6); rail(x1, 3.8, x1, z1); // porteira aberta virada para a estrada do lago
    const hay = lambert('#e7c45a');
    [[-20.2, 5.2], [-19.4, 5.3]].forEach(([x, z]) => { const h = add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 12).rotateZ(Math.PI / 2), hay), x, 0.32, z); h.rotation.y = 0.3; });

    // Postes: luz quente à noite.
    const lampMat = new THREE.MeshLambertMaterial({ color: '#fef3c7', emissive: '#f59e0b', emissiveIntensity: 0 });
    LAMPS.forEach(({ x, z }) => {
        add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), lambert('#334155')), x, 1.1, z);
        add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), lambert('#1e293b')), x, 2.25, z);
        add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), lampMat), x, 2.08, z);
        colliders.push({ type: 'circle', x, z, r: 0.18 });
    });

    // Modelos do pacote da fazenda/natureza (chegam depois, junto com o resto do cenário).
    const addModels = ({ prop, instanced }) => {
        prop('farm', 'ChickenCoop', { x: -19.6, z: 2, height: 1.9, rotY: Math.PI / 2 }, { type: 'box', minX: -20.8, maxX: -18.4, minZ: 1, maxZ: 3 });
        prop('farm', 'OpenBarn', { x: OPEN_BARN.x, z: OPEN_BARN.z, height: 3.4, rotY: -Math.PI / 2 }, { type: 'box', minX: OPEN_BARN.x - 1.8, maxX: OPEN_BARN.x + 1.8, minZ: OPEN_BARN.z - 2.2, maxZ: OPEN_BARN.z + 2.2 });
        // Pomar em fileiras.
        const trees = [];
        for (let i = 0; i < ORCHARD.cols; i++) for (let j = 0; j < ORCHARD.rows; j++) {
            const x = ORCHARD.x + (i - 1) * ORCHARD.gap, z = ORCHARD.z + (j - 1) * ORCHARD.gap;
            trees.push({ x, z, height: 3.2 + ((i + j) % 2) * 0.4, rotY: i * 1.7 + j });
            colliders.push({ type: 'circle', x, z, r: 0.5 });
        }
        instanced('CommonTree_3', trees);
        // Taboas e flores na beira do lago.
        const shore = [];
        for (let a = 0; a < Math.PI * 2; a += 0.55) {
            if (Math.abs(a - 0.1) < 0.5) continue; // deixa o píer livre
            shore.push({ x: POND.x + Math.cos(a) * (POND.rx + 0.35), z: POND.z + Math.sin(a) * (POND.rz + 0.35), height: 0.4 + (a % 0.2), rotY: a });
        }
        instanced('Fern_1', shore.filter((_, i) => i % 2 === 0));
        instanced('Flower_4_Group', shore.filter((_, i) => i % 2 === 1).map(s => ({ ...s, height: 0.35 })));
    };

    const shimmer = new THREE.Color('#4fb6dd'), shimmer2 = new THREE.Color('#6cc8e8');
    const update = (time, night) => {
        waterMat.color.copy(shimmer).lerp(shimmer2, (Math.sin(time * 0.8) + 1) * 0.25);
        waterMat.emissiveIntensity = night ? 0.12 : 0.25;
        lampMat.emissiveIntensity = night ? 1.4 : 0;
        lampMat.color.set(night ? '#fde68a' : '#fef3c7');
    };
    return { addModels, update };
}
