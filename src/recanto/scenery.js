// Recanto do Elo · cenário em volta da fazenda (mapa maior, Etapa 5): lago com píer e banco e postes que acendem à noite.
// Galinheiro, celeiro aberto e as outras construções são compradas (estate.js); terrenos à venda também.
// Os lugares ficam reservados (nada de árvore aleatória em cima) e os caminhos ligam tudo à estrada.

import * as THREE from 'three';
import { FARM_CORE } from './outskirts.js';
import { buildTrails } from './trails.js';
import { FARM_PIER } from './pier.js';
import { thing } from './things.js';
import { createWater } from './water.js';

const glowTexture = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d'), light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, 0.95], [0.25, 0.55], [0.55, 0.18], [1, 0]].forEach(([at, a]) => light.addColorStop(at, `rgba(255,255,255,${a})`));
    g.fillStyle = light; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
};

export { FARM_HALF as WORLD_HALF } from './outskirts.js';

export const POND = { x: -15, z: 14, rx: 3.6, rz: 2.8 };
// Banco do lago: meio do assento, altura do topo do assento, para onde se olha (o lago) e onde se fica de pé ao levantar.
export const LAKE_BENCH = { x: POND.x, z: POND.z + POND.rz + 1.45, rot: Math.PI, seatY: 0.455, exit: 0.75 };
const LAMPS = [-19, -12.5, -3, 4.2, 15, 20.5].map(x => ({ x, z: -2.65 }));

// Caminhos novos (x, z, largura, profundidade) e o trecho que substitui a estrada principal.
export const MAIN_ROAD = [0, -1.6, FARM_CORE * 2, 1.2];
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

export function buildScenery({ scene, colliders, ground }) {
    const group = new THREE.Group();
    scene.add(group);
    buildTrails(group, ground, colliders);

    // Lago: areia, água, píer, barquinho e banco.
    ground.set('lake', [{ kind: 'sand', x: POND.x, z: POND.z, rx: POND.rx + 0.75, rz: POND.rz + 0.75 }]);
    const water = createWater({ x: POND.x, z: POND.z, rx: POND.rx + 0.12, rz: POND.rz + 0.12 });
    group.add(water.mesh);
    // Elipse de colisão: alguns círculos ao longo do lago.
    for (let k = -2; k <= 2; k++) colliders.push({ type: 'circle', lake: true, x: POND.x + k * POND.rx * 0.36, z: POND.z, r: POND.rz * (1 - Math.abs(k) * 0.16) });
    thing('Pier', { ...FARM_PIER, group });
    const boat = thing('Rowboat', { x: POND.x + 1.1, z: POND.z + 1.0, rotY: 0.35, group });
    const B = LAKE_BENCH;
    thing('LakeBench', { x: B.x, z: B.z, rotY: B.rot, group });
    colliders.push({ type: 'box', minX: B.x - 0.75, maxX: B.x + 0.75, minZ: B.z - 0.25, maxZ: B.z + 0.35 });

    // Postes: o vidro acende à noite (setWorldLights) e uma roda de luz quente aparece no chão.
    const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffb866', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const glowGeo = new THREE.PlaneGeometry(5.2, 5.2).rotateX(-Math.PI / 2);
    const lamps = LAMPS.map(({ x, z }) => {
        const hit = { type: 'circle', x, z, r: 0.18 }, lamp = thing('Lamp', { x, z, group }), glow = new THREE.Mesh(glowGeo, glowMat);
        colliders.push(hit);
        glow.position.y = 0.03; glow.userData.glass = true; glow.renderOrder = -1;
        lamp.add(glow);
        return { x, hit, lamp };
    });
    // Nenhum poste fica na frente da casa, da placa de recados ou do correio: o que atrapalha vai para o lado mais perto.
    const clearDoor = ({ x: doorX, x0, x1 }) => lamps.forEach(l => {
        const a = Math.min(doorX - 3.5, x0 - 0.7), b = Math.max(doorX + 1.3, x1 + 0.7);
        l.hit.x = l.lamp.position.x = l.x <= a || l.x >= b ? l.x : l.x - a < b - l.x ? a : b;
    });

    // Modelos do pacote da fazenda/natureza (chegam depois, junto com o resto do cenário).
    const addModels = ({ instanced }) => {
        // Taboas, flores e pedras na beira do lago.
        // Deixa livres a entrada do píer e o ponto de levantar do banco.
        const shoreFree = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.5 && Math.abs(a - Math.PI / 2) > 0.32;
        const shore = [];
        for (let a = 0; a < Math.PI * 2; a += 0.55) {
            if (!shoreFree(a)) continue;
            shore.push({ x: POND.x + Math.cos(a) * (POND.rx + 0.35), z: POND.z + Math.sin(a) * (POND.rz + 0.35), height: 0.4 + (a % 0.2), rotY: a });
        }
        instanced('Reeds', shore.filter((_, i) => i % 2 === 0).map(s => ({ ...s, height: 0.85 + (s.rotY % 0.3) })));
        instanced('Lily', [[-1.8, 0.7, 0.2], [1.1, -1.3, 2.1], [0.2, 1.5, 4]].map(([dx, dz, rotY]) => ({ x: POND.x + dx, z: POND.z + dz, y: 0.03, rotY, scale: 1.15 })));
        instanced('Flower_4_Group', shore.filter((_, i) => i % 2 === 1).map(s => ({ ...s, height: 0.35 })));
        const rim = (n, k, out) => Array.from({ length: n }, (_, i) => ({ a: (i + 0.35 * Math.sin(i * k)) / n * Math.PI * 2 + 0.2, i })).filter(({ a }) => shoreFree(a))
            .map(({ a, i }) => ({ x: POND.x + Math.cos(a) * (POND.rx + out), z: POND.z + Math.sin(a) * (POND.rz + out), rotY: i * 2.1, scale: 0.75 + 0.4 * Math.abs(Math.sin(i * 1.7)) }));
        instanced('Pebble_Round_1', rim(16, 2.3, 0.22));
        instanced('Rock_Medium_2', rim(6, 1.1, 0.3).map(s => ({ ...s, scale: s.scale * 0.34 })));
    };

    const update = (time, night) => {
        water.update(time, night);
        boat.position.y = Math.sin(time * 1.1) * 0.018; boat.rotation.z = Math.sin(time * 0.9) * 0.03; boat.rotation.x = Math.sin(time * 0.7 + 1) * 0.02;
        glowMat.opacity = night ? 0.5 : 0; glowMat.visible = !!night;
    };
    return { addModels, update, clearDoor, dispose: water.dispose };
}
