// Recanto do Elo · Akai Ville: a barraca de peixe da feira. Três caixas com gelo mostram os peixes que hoje têm preço diferente,
// e a lousa na frente anuncia o peixe do dia. Muda à meia-noite, como os preços.

import * as THREE from 'three';
import { dayFish, stallFish } from '../../shared/recanto-peixaria.js';
import { fishThing } from './fishing-water.js';
import { fitLine, paintedText } from './things.js';

// Medidas no mapa da vila: o balcão da feira, que olha para a praça (−x).
const TOP = { x: 8.33, y: 1.08, crates: [0.24, 1, 1.76] }, BOARD = { x: 7.66, y: 0.52, z: 1, w: 1.15, h: 0.45 };
const ICE = 260; // pedras em cada caixa
// Quantos cabem na caixa, lado a lado: [para o lado, para a frente, giro].
const LAYOUTS = {
    2: [[-0.13, 0, 0.1], [0.13, 0, -0.06]],
    3: [[-0.19, 0, 0.12], [0, 0.02, -0.04], [0.19, -0.01, 0.06]],
    4: [[-0.15, -0.12, 0.1], [0.12, -0.12, -0.08], [-0.12, 0.13, -0.06], [0.15, 0.12, 0.1]]
};

export function createFishStall(parent) {
    const group = new THREE.Group(); parent.add(group);
    const look = new THREE.MeshStandardMaterial({ color: '#cfeaf7', roughness: 0.3, emissive: '#7fc4e4', emissiveIntensity: 0.22 });
    const bedShape = new THREE.BoxGeometry(0.56, 0.12, 0.62), cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.06, 0.075), look, ICE * TOP.crates.length);
    let seed = 7, k = 0, shown = null, catches = null, board = null;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, at = new THREE.Object3D();
    for (const z of TOP.crates) {
        const bed = new THREE.Mesh(bedShape, look); bed.position.set(TOP.x, TOP.y, z); bed.receiveShadow = true; group.add(bed);
        for (let i = 0; i < ICE; i++) { // um montinho, mais alto no meio
            const a = (rand() - 0.5) * 0.54, b = (rand() - 0.5) * 0.6;
            at.position.set(TOP.x + a, TOP.y + 0.055 + 0.045 * (1 - (a / 0.27) ** 2) * (1 - (b / 0.3) ** 2) + rand() * 0.025, z + b);
            at.rotation.set(rand() * 0.9, rand() * 3, rand() * 0.9); at.updateMatrix(); cubes.setMatrixAt(k++, at.matrix);
        }
    }
    cubes.receiveShadow = true; group.add(cubes);

    const clearBoard = () => { if (!board) return; group.remove(board); board.geometry.dispose(); board.material.map.dispose(); board.material.dispose(); board = null; };
    const fill = day => {
        if (catches) group.remove(catches);
        catches = new THREE.Group(); group.add(catches);
        stallFish(day).forEach(({ model, cm, n }, i) => LAYOUTS[n].forEach(([side, front, turn]) => {
            const fish = fishThing(model, cm, catches);
            fish.position.set(TOP.x + front, TOP.y + 0.145, TOP.crates[i] + side);
            fish.rotation.order = 'YXZ'; fish.rotation.set(0, -0.85 + turn, -1.3); // deitado de lado no gelo
        }));
        clearBoard();
        board = paintedText(BOARD.w, BOARD.h, 556, (g, w, h) => {
            g.fillStyle = '#8d5a2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f3b2d'; g.fillRect(14, 14, w - 28, h - 28);
            g.fillStyle = '#f4f1e6'; fitLine(g, 'Peixe do dia', 50, w - 80, 800); g.fillText('Peixe do dia', w / 2, h * 0.31);
            const text = `${dayFish(day).name} +50%`; g.fillStyle = '#ffe27a'; fitLine(g, text, 80, w - 90, 900); g.fillText(text, w / 2, h * 0.65);
        });
        Object.assign(board.material, { emissive: new THREE.Color('#ffffff'), emissiveMap: board.material.map, emissiveIntensity: 0.4 }); // dá para ler na sombra do toldo e à noite
        board.position.set(BOARD.x, BOARD.y, BOARD.z); board.rotation.y = -Math.PI / 2; group.add(board);
    };
    return {
        update(day) { if (day !== shown) { shown = day; fill(day); } },
        dispose() { clearBoard(); bedShape.dispose(); cubes.geometry.dispose(); cubes.dispose(); look.dispose(); group.removeFromParent(); }
    };
}
