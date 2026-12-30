// O fogão em 3D: a panela com a comida dourando, a colher na mão, o vapor e o prato pronto. Tudo feito aqui, com formas simples.
import * as THREE from 'three';
import { PAN_SPOT as PAN } from './stove-shot.js';

const STEAM = [[-0.03, 0], [0.03, 0.2], [-0.02, 0.4], [0.04, 0.6], [0, 0.8]];
const FLIP_S = 0.55, BURNT = new THREE.Color('#4a2a18'), WHITE = new THREE.Color('#ffffff'), GREY = new THREE.Color('#9b948d');

// ---------- Comida ----------
// Superfície empanada: a esfera com a casca irregular.
const crumbs = () => {
    const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.05 * Math.sin(x * 31 + z * 17) * Math.cos(y * 27 + x * 13);
        p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return g;
};
// O pão: a esfera com o fundo reto, para assentar na panela e no prato.
const loaf = () => {
    const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.35) p.setY(i, -0.35);
    g.computeVertexNormals();
    return g;
};
const SHAPES = {
    ball: () => new THREE.SphereGeometry(1, 24, 16), crumbs, loaf, disc: () => new THREE.CylinderGeometry(1, 1, 1, 40), pie: () => new THREE.CylinderGeometry(1, 0.88, 1, 40),
    half: () => new THREE.CylinderGeometry(1, 1, 1, 32, 1, false, 0, Math.PI), box: () => new THREE.BoxGeometry(1, 1, 1), ring: () => new THREE.TorusGeometry(1, 0.13, 8, 32).rotateX(Math.PI / 2), tail: () => new THREE.ConeGeometry(1, 1, 4).rotateZ(Math.PI / 2)
};
const ringOf = (n, r, y, more = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 + more; return [Math.cos(a) * r, y, Math.sin(a) * r, a]; });
// Cada camada: [forma, tamanho (x, y, z), cor crua, cor pronta, lugares (x, y, z, giro)]. Medidas em metros, a partir do fundo da panela.
const FOOD = {
    pao: [['loaf', [0.082, 0.046, 0.06], '#f4e6c6', '#cd873b', [[0, 0.016, 0, 0.3]]], ['ball', [0.007, 0.0465, 0.055], '#f7ecd2', '#f0cd92', [[-0.034, 0.016, 0.01, 0.75], [0.034, 0.016, -0.01, 0.75]]], ['ball', [0.007, 0.051, 0.061], '#f7ecd2', '#f0cd92', [[0, 0.016, 0, 0.75]]]],
    geleia: [['disc', [0.1, 0.014, 0.1], '#9a68bd', '#5c2272', [[0, 0.006, 0, 0]]], ['ball', [0.015, 0.012, 0.015], '#5d3183', '#3b1250', [...ringOf(6, 0.062, 0.015), ...ringOf(3, 0.026, 0.015, 0.5)]]],
    bolinho: [['ball', [0.043, 0.036, 0.043], '#fdfcf6', '#f1dcae', ringOf(3, 0.05, 0.026)], ['box', [0.03, 0.022, 0.006], '#2f5a3c', '#1f3f2a', ringOf(3, 0.088, 0.018).map(([x, y, z, a]) => [x, y, z, Math.PI / 2 - a])]],
    peixe: [['crumbs', [0.066, 0.024, 0.032], '#f1dfb9', '#dc8f30', [[-0.006, 0.02, -0.042, 0.25], [0.008, 0.02, 0.042, -0.15]]], ['tail', [0.03, 0.036, 0.012], '#f1dfb9', '#dc8f30', [[-0.074, 0.02, -0.025, 0.25], [-0.06, 0.02, 0.031, -0.15]]]],
    salada: [['ball', [0.036, 0.011, 0.025], '#a5df72', '#63a843', [...ringOf(7, 0.066, 0.014), ...ringOf(4, 0.028, 0.026, 0.4)]], ['disc', [0.013, 0.007, 0.013], '#ffa64d', '#ef7d1a', [...ringOf(5, 0.05, 0.031, 0.3), [0, 0.04, 0, 0]]]],
    macarrao: [['ring', [0.05, 0.05, 0.05], '#f9e8ae', '#f0c660', [[-0.03, 0.012, 0, 0], [0.03, 0.014, 0.01, 1], [0, 0.018, -0.03, 2], [0, 0.022, 0.03, 3], [0.005, 0.028, 0, 1.5]]], ['ring', [0.028, 0.05, 0.028], '#f9e8ae', '#f0c660', [[0, 0.03, 0, 0], [0.02, 0.033, 0.01, 1]]], ['ball', [0.038, 0.013, 0.034], '#e07a66', '#c22f1d', [[0, 0.041, 0, 0.4]]]],
    sopa: [['disc', [0.1, 0.018, 0.1], '#f6c783', '#e8801f', [[0, 0.008, 0, 0]]], ['ball', [0.01, 0.004, 0.006], '#8fc95c', '#4f8f34', ringOf(6, 0.045, 0.019)]],
    risoto: [['disc', [0.098, 0.018, 0.098], '#faf5e6', '#ead39a', [[0, 0.008, 0, 0]]], ['ball', [0.008, 0.005, 0.004], '#ffffff', '#fbeecb', [...ringOf(16, 0.08, 0.018), ...ringOf(10, 0.05, 0.019, 0.3), ...ringOf(5, 0.022, 0.019, 0.7)]], ['ball', [0.02, 0.011, 0.015], '#c9a283', '#8a5a36', [...ringOf(5, 0.06, 0.022, 0.2), [0.01, 0.024, 0.006, 0]]]],
    omelete: [['half', [0.088, 0.02, 0.088], '#fff1a8', '#f3b93a', [[0, 0.012, -0.03, -Math.PI / 2]]], ['half', [0.082, 0.018, 0.082], '#fff6c8', '#f7cb5c', [[0.004, 0.03, -0.028, -Math.PI / 2 + 0.06]]], ['ball', [0.007, 0.003, 0.007], '#9fd06a', '#4f8f34', [[-0.03, 0.04, 0, 0], [0.01, 0.04, 0.02, 0], [0.04, 0.04, -0.01, 0]]]],
    bolomilho: [['pie', [0.078, 0.05, 0.078], '#fbeaa6', '#dd9c38', [[0, 0.025, 0, 0]]], ['ball', [0.074, 0.012, 0.074], '#fdf1bd', '#efb94c', [[0, 0.05, 0, 0]]], ['ball', [0.006, 0.005, 0.006], '#ffe36b', '#ffd23e', [...ringOf(7, 0.05, 0.059), ...ringOf(3, 0.02, 0.0615)]]],
    torta: [['pie', [0.092, 0.03, 0.092], '#f5e4bd', '#cd8c42', [[0, 0.015, 0, 0]]], ['disc', [0.078, 0.004, 0.078], '#f7dc9a', '#d98a2c', [[0, 0.031, 0, 0]]], ['box', [0.158, 0.005, 0.012], '#f8ebcc', '#e0a55a', [[0, 0.035, -0.032, 0], [0, 0.035, 0, 0], [0, 0.035, 0.032, 0], [-0.032, 0.038, 0, Math.PI / 2], [0, 0.038, 0, Math.PI / 2], [0.032, 0.038, 0, Math.PI / 2]]]],
    pizza: [['disc', [0.1, 0.014, 0.1], '#f6e6c2', '#d99b4c', [[0, 0.007, 0, 0]]], ['disc', [0.086, 0.004, 0.086], '#e8705c', '#c93a22', [[0, 0.0155, 0, 0]]], ['ball', [0.022, 0.006, 0.018], '#fff3cf', '#ffd76b', [...ringOf(6, 0.056, 0.018), [0, 0.018, 0, 0]]], ['ball', [0.012, 0.003, 0.007], '#8fce5d', '#3f8a36', ringOf(3, 0.036, 0.024, 0.5)]]
};
const GEO = new Map();
const shape = name => { if (!GEO.has(name)) GEO.set(name, SHAPES[name]()); return GEO.get(name); };
const paint = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
const solid = (name, size, material, at = [0, 0, 0]) => { const m = new THREE.Mesh(shape(name), material); m.scale.set(...size); m.position.set(...at); return m; };

function makeFood(id) {
    const food = new THREE.Group(), layers = FOOD[id].map(([name, size, raw, done, places]) => {
        const material = paint(raw);
        places.forEach(([x, y, z, turn]) => { const m = solid(name, size, material, [x, y, z]); m.rotation.y = turn; food.add(m); });
        return { material, raw: new THREE.Color(raw), done: new THREE.Color(done) };
    });
    // golden e dark: de 0 a 1 (cook-pan.js).
    food.userData.heat = ({ golden, dark }) => layers.forEach(l => l.material.color.copy(l.raw).lerp(l.done, golden).lerp(BURNT, dark));
    return food;
}
const makePan = () => {
    const pan = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: '#2b2d3a', roughness: 0.5, side: THREE.DoubleSide });
    const side = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.11, 0.04, 40, 1, true), iron);
    pan.add(side, solid('disc', [0.112, 0.009, 0.112], paint('#1f212b', 0.5), [0, -0.016, 0]), solid('disc', [0.115, 0.004, 0.115], paint('#3a2c1c'), [0, -0.007, 0]));
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.0135, 0.15, 4, 12), paint('#b8672e'));
    handle.rotation.z = Math.PI / 2; handle.position.set(0.212, 0.013, 0); pan.add(handle);
    pan.rotation.y = 0.3;
    return pan;
};
const makeSpoon = () => {
    const spoon = new THREE.Group(), wood = paint('#c98b4e', 0.8);
    spoon.add(solid('disc', [0.009, 0.23, 0.009], wood, [0, 0.115, 0]), solid('box', [0.05, 0.06, 0.009], wood, [0, 0.02, 0])); // a ponta fica na origem
    return spoon;
};
const makePlate = id => {
    const plate = new THREE.Group(), food = makeFood(id);
    food.userData.heat({ golden: 1, dark: 0 });
    food.position.y = 0.011; food.scale.setScalar(1.05);
    const rim = new THREE.Mesh(shape('ring'), paint('#f27ba8', 0.45));
    rim.scale.set(0.146, 0.03, 0.146); rim.position.y = 0.012;
    const china = new THREE.Mesh(shape('pie'), paint('#fdfaf4', 0.45));
    china.scale.set(0.156, 0.02, 0.156);
    plate.add(china, rim, food);
    return plate;
};
let puff = null;
const puffTexture = () => {
    if (puff) return puff;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), glow = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    glow.addColorStop(0, 'rgba(255,255,255,.95)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow; g.fillRect(0, 0, 64, 64);
    return (puff = new THREE.CanvasTexture(c));
};

export function createStoveScene({ scene }) {
    const spot = new THREE.Group(); // o fogão em uso: posição e giro dele no mundo
    spot.visible = false; scene.add(spot);
    let pan = null, spoon = null, steam = [], food = null, clock = 0, flip = 0, heat = { golden: 0, dark: 0 }, held = null, served = null;
    const hand = new THREE.Vector3(), tip = new THREE.Vector3(), line = new THREE.Vector3(), DOWN = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
    // A forma é de todos; só o material é de cada peça.
    const drop = group => { group?.removeFromParent(); group?.traverse(o => { if (o.isMesh) o.material.dispose(); }); };
    const build = () => {
        if (pan) return;
        pan = makePan(); pan.position.set(PAN.x, PAN.y, PAN.z);
        spoon = makeSpoon(); scene.add(spoon);
        steam = STEAM.map(([x, start]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, opacity: 0 })); s.userData = { x, start }; spot.add(s); return s; });
        spot.add(pan);
    };
    const pan3 = {
        // stove: { x, z, rot }, o fogão no mundo.
        begin(id, stove) {
            build(); drop(food);
            food = makeFood(id); food.position.y = -0.004; food.scale.setScalar(1.08); pan.add(food);
            spot.position.set(stove.x, 0, stove.z); spot.rotation.y = stove.rot; spot.visible = true;
            clock = flip = 0; this.heat({ golden: 0, dark: 0 });
        },
        heat(now) { heat = now; food?.userData.heat(now); },
        flip() { flip = FLIP_S; },
        // wrist(out): a mão que segura a colher, no mundo.
        update(dt, wrist) {
            if (!spot.visible) return;
            clock += dt; flip = Math.max(0, flip - dt);
            const k = 1 - flip / FLIP_S, jump = flip ? Math.sin(k * Math.PI) : 0;
            food.position.y = -0.004 + jump * 0.13; food.rotation.x = flip ? k * Math.PI * 2 : 0;
            const strong = 0.18 + heat.golden * 0.45 + heat.dark * 0.6;
            steam.forEach(s => {
                const t = (clock * 0.42 + s.userData.start) % 1;
                s.position.set(PAN.x + s.userData.x + Math.sin((clock + s.userData.start * 7) * 1.7) * 0.02, PAN.y + 0.05 + t * 0.42, PAN.z);
                s.scale.setScalar(0.1 + t * 0.2);
                s.material.opacity = Math.sin(t * Math.PI) * strong; s.material.color.copy(tint.copy(WHITE).lerp(GREY, Math.min(1, heat.dark * 2)));
            });
            const turn = clock * 3.1;
            tip.set(PAN.x - 0.02 + Math.cos(turn) * 0.035, PAN.y + 0.022 + jump * 0.06, PAN.z + 0.05 + Math.sin(turn) * 0.022); spot.localToWorld(tip);
            spoon.visible = !!wrist?.(hand) && hand.distanceTo(tip) < 0.62;
            if (spoon.visible) { spoon.position.copy(tip); spoon.quaternion.setFromUnitVectors(DOWN, line.copy(hand).sub(tip).normalize()); }
        },
        end() { spot.visible = false; if (spoon) spoon.visible = false; drop(food); food = null; },
        get on() { return spot.visible; }
    };
    return {
        pan: pan3,
        // O prato nas mãos do personagem. hold(null) guarda.
        hold(id) { if (held?.userData.id === id) return; drop(held); held = id ? makePlate(id) : null; if (held) { held.userData.id = id; held.visible = false; scene.add(held); } },
        carry(char) {
            if (!held) return;
            held.visible = !!char?.hands?.(hand);
            if (!held.visible) return;
            const yaw = char.group.rotation.y;
            held.position.set(hand.x + Math.sin(yaw) * 0.12, hand.y + 0.035, hand.z + Math.cos(yaw) * 0.12); held.rotation.y = yaw;
        },
        // O prato na mesa. serve(null) tira.
        serve(id, at) { drop(served); served = id ? makePlate(id) : null; if (served) { served.position.set(at.x, at.y + 0.012, at.z); scene.add(served); } },
        dispose() {
            pan3.end(); drop(held); drop(served); drop(pan); drop(spoon);
            steam.forEach(s => s.material.dispose()); spot.removeFromParent();
        }
    };
}
