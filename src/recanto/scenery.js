// Recanto do Elo · cenário em volta da fazenda (mapa maior, Etapa 5): lago com píer e banco e postes que acendem à noite.
// Galinheiro, celeiro aberto e as outras construções são compradas (estate.js); terrenos à venda também.
// Os lugares ficam reservados (nada de árvore aleatória em cima) e os caminhos ligam tudo à estrada.

import * as THREE from 'three';

export const WORLD_HALF = 23; // metade do lado andável (era 17)

const POND = { x: -15, z: 14, rx: 3.6, rz: 2.8 };
// Banco do lago: meio do assento, altura do topo do assento, para onde se olha (o lago) e onde se fica de pé ao levantar.
export const LAKE_BENCH = { x: -11.4, z: 13.6, rot: Math.PI, seatY: 0.46, exit: 0.75 };
const LAMPS = [-19, -12.5, -3, 4.2, 15, 20.5].map(x => ({ x, z: -2.65 }));

// Caminhos novos (x, z, largura, profundidade) e o trecho que substitui a estrada principal.
export const MAIN_ROAD = [0, -1.6, WORLD_HALF * 2, 1.2];
export const SCENERY_PATHS = [
    [-13, 4.6, 1.2, 11.2],                       // estrada → lago
    [17.5, 4.6, 1.2, 12.4],                      // estrada → terreno do leste
    [3, 9.6, 1.4, 2.8],                          // portão da plantação → terreno do sul
    [-14.2, 3.2, 2.4, 1.2]                       // porteira do cercado
];
export const SCENERY_RESERVED = [
    { x: POND.x, z: POND.z, r: 4.8 },
    { x: LAKE_BENCH.x, z: LAKE_BENCH.z, r: 1.2 },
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
    const B = LAKE_BENCH;
    box(1.4, 0.08, 0.45, wood, B.x, B.seatY - 0.04, B.z);                                      // banco
    box(1.4, 0.4, 0.08, wood, B.x, B.seatY + 0.2, B.z + 0.25);
    [[-0.6, -0.15], [0.6, -0.15], [-0.6, 0.15], [0.6, 0.15]].forEach(([dx, dz]) => box(0.08, 0.42, 0.08, '#7c4f2c', B.x + dx, 0.21, B.z + dz));
    colliders.push({ type: 'box', minX: B.x - 0.75, maxX: B.x + 0.75, minZ: B.z - 0.25, maxZ: B.z + 0.35 });

    // Postes: luz quente à noite.
    const lampMat = new THREE.MeshLambertMaterial({ color: '#fef3c7', emissive: '#f59e0b', emissiveIntensity: 0 });
    const lamps = LAMPS.map(({ x, z }) => {
        const hit = { type: 'circle', x, z, r: 0.18 };
        colliders.push(hit);
        return { x, hit, parts: [add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), lambert('#334155')), x, 1.1, z), add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), lambert('#1e293b')), x, 2.25, z), add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), lampMat), x, 2.08, z)] };
    });
    // Nenhum poste fica na frente da casa, da placa de recados ou do correio: o que atrapalha vai para o lado mais perto.
    const clearDoor = ({ x: doorX, x0, x1 }) => lamps.forEach(l => {
        const a = Math.min(doorX - 3.5, x0 - 0.7), b = Math.max(doorX + 1.3, x1 + 0.7), x = l.x <= a || l.x >= b ? l.x : l.x - a < b - l.x ? a : b;
        l.hit.x = x;
        l.parts.forEach(p => { p.position.x = x; p.updateMatrix(); });
    });

    // Modelos do pacote da fazenda/natureza (chegam depois, junto com o resto do cenário).
    const addModels = ({ instanced }) => {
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
    return { addModels, update, clearDoor };
}
