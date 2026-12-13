// A área antiga continua sendo a referência do quintal e da distribuição aleatória.
export const FARM_CORE = 23;
export const FARM_HALF = 31;
export const VILLAGE_HALF = 25;

// Circuito contínuo com cantos arredondados. Coordenadas locais da área.
export function outskirts(village) {
    const r = village ? 22 : 27;
    const route = [], flowers = [], trees = [], lamps = [];
    const point = (side, x, z) => [{ x, z }, { x: -z, z: x }, { x: -x, z: -z }, { x: z, z: -x }][side];
    for (let side = 0; side < 4; side++) {
        const steps = 28;
        for (let i = 0; i < steps; i++) {
            const a = i / steps * 2 - 1;
            const x = a * (r - 2.5);
            const z = -r + 2.5 * a ** 10 + Math.sin(a * 6.28) * 0.48;
            const p = point(side, x, z);
            route.push([p.x, p.z]);
            // Reservar as entradas e a vista a partir da varanda.
            if ((side % 2 && Math.abs(x) < 4) || (!(side % 2) && Math.abs(x) < 4.5)) continue;
            const sign = i % 2 ? 1 : -1;
            flowers.push({ ...point(side, x, z + sign * (1.55 + 0.24 * Math.sin(i))), scale: 0.88 + 0.16 * Math.sin(i * 2), rotY: i * 2 });
            if (i === 5 || i === 23) lamps.push(point(side, x, z - 1.35));
            else if (i % 3 === 1 && i > 1 && i < 27) trees.push({ ...point(side, x, z - 2.4), rotY: i, scale: 0.9 + Math.sin(i) * 0.12 });
        }
    }
    route.push(route[0]);
    const shapes = [{ kind: 'earth', line: route, w: 1.85 }];
    if (village) {
        shapes.push({ kind: 'cobble', x: 0, z: -22, rx: 4.5, rz: 2.5 },
            { kind: 'earth', line: [[0, 18], [0, 22]], w: 2.35 },
            { kind: 'earth', line: [[-3.5, -4.5], [-5, -7], [-5, -15], [0, -21]], w: 1.8 });
    } else {
        shapes.push({ kind: 'earth', line: [[-r, -1.6], [r, -1.6]], w: 1.4 });
    }
    return { shapes, flowers, trees, lamps };
}
