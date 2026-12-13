// Os lotes ficam no grupo da área. Só o desenho do chão e as colisões usam coordenadas mundiais.
import { outskirts } from './outskirts.js';
import { fenceLine, things } from './things.js';

export function buildTrails(group, ground, colliders, origin = null) {
    const { x: ox, z: oz } = origin || { x: 0, z: 0 };
    const { shapes, flowers, trees, lamps } = outskirts(!!origin);
    ground.set('trails', shapes.map(s => s.line
        ? { ...s, line: s.line.map(([x, z]) => [x + ox, z + oz]) }
        : { ...s, x: s.x + ox, z: s.z + oz }));
    const place = (name, items, r) => {
        things(name, items, group);
        if (r) for (const p of items) colliders.push({ type: 'circle', x: ox + p.x, z: oz + p.z, r });
    };
    if (origin) {
        // Mirante voltado para a torre. O jardim fica depois do arco de entrada.
        const posts = [], rails = [];
        fenceLine(posts, rails, -4, -24, 4, -24);
        place('FencePost', posts);
        place('FenceRail', rails);
        colliders.push({ type: 'box', minX: ox - 4, maxX: ox + 4, minZ: oz - 24.1, maxZ: oz - 23.9 });
        place('LakeBench', [-2, 2].map(x => ({ x, z: -23.25 })), 0.65);
        for (const sign of [-1, 1]) {
            lamps.push({ x: 3.8 * sign, z: -23.3 });
            trees.push({ x: sign * 3.8, z: 24, scale: 0.9 });
            for (let i = 0; i < 8; i++) flowers.push({ x: sign * (1.75 + 0.32 * i), z: 20.2 + 0.35 * Math.cos(i * 0.7) });
        }
    } else {
        for (let i = -3; i <= 3; i++) {
            trees.push({ x: i * 3, z: -30 + Math.cos(i * 2) * 0.45, scale: 1.2 });
            flowers.push({ x: i, z: 29.1 + Math.sin(i) * 0.5 }, { x: i, z: 25.1 + Math.sin(i) * 0.5 });
        }
    }
    place('Lamp', lamps, 0.2);
    place('CommonTree_2', trees.filter(p => p.z >= 0), 0.45);
    place('Pine_2', trees.filter(p => p.z < 0), 0.45);
    place('Flower_3_Group', flowers.filter((_, i) => i % 2));
    place('Flower_4_Group', flowers.filter((_, i) => !(i % 2)));
}
