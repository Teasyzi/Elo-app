// Recanto do Elo · os prédios, a praça e os enfeites da Akai Ville (modelos de scripts/blender/town.py e plaza.py).
// Coordenadas da vila. Cada lugar diz o modelo, o giro e as caixas em que ninguém passa, medidas no próprio modelo:
// [x0, x1, z0, z1, altura]. Com altura, a caixa também segura a câmera: o modelo em si ela atravessa.

import * as THREE from 'three';
import { makeProp } from './world-assets.js';
import { addSign, paintedText, fitLine, thing, things } from './things.js';
import { createFlames, createSmoke } from './fire.js';
import { recantoClockLabel } from '../../shared/recanto.js';

const E = -Math.PI / 2, W = Math.PI / 2; // frente virada para o oeste (quem fica a leste) e para o leste
export const FIRE = { x: 0, z: 2 };       // fogueira da praça
const STALL = [[-1.4, 1.4, -0.85, 0.85]];

const PLACES = [
    // [modelo, x, z, giro, caixas ou raio]
    ['AkaiInn', 0, -10, 0, [[-3.4, 3.4, -3, 3, 5.4], [-1.6, 1.6, 3, 4]]],
    ['FlowerShop', -11, -10.6, 0.62, [[-2.25, 2.25, -1.9, 1.9, 4.2], [-1.8, 0.2, 1.9, 2.8]]],
    ['Bakery', -15.2, -3.8, W, [[-2.45, 2.45, -1.85, 1.85, 4], [-4, -2.4, -1.4, 0.7, 1.7], [1.8, 2.5, 1.9, 2.7]]],
    ['Forge', -13, 6.1, W, [[-0.3, 3.3, -1.95, 1.95, 3.8], [-2.95, -1.35, -1.5, -0.2, 1.7], [-3.4, -0.3, -1.9, -1.55], [-2.1, -1.4, 0.65, 1.25], [-3.25, -2.65, 0.25, 0.85], [-3.42, -3.18, 1.88, 2.12], [-1.83, -1.59, 1.88, 2.12], [-4.2, -3.3, -1.35, -0.45], [2.65, 3.25, 1.95, 2.55]]],
    ['BellTower', 11.5, -12, -0.6, [[-1.7, 1.7, -1.7, 1.7, 8]]],
    ['Mill', 15.9, -1.5, E, [[-1.95, 1.95, -1.95, 1.95, 6], [-1.85, 1.95, 1.9, 2.75]]],
    ['Stable', 14.2, 13, E, [[-3.05, 3.05, -1.8, 1.8, 3.8], [-1.95, -0.35, 2.4, 3], [2.1, 3.1, 1.8, 3.1], [0.4, 1.5, 2.2, 3]]],
    ['Gazebo', -5.8, -3.2, 0.5, 1.95],
    ['Harvest', 8.6, -2.8, E, STALL], ['Grove', 8.6, 1, E, STALL], ['Sunrise', 8.6, 4.8, E, STALL],
    ['FirePit', FIRE.x, FIRE.z, 0, 0.95],
    ['LogBench', -2.7, 2, W, [[-0.95, 0.95, -0.24, 0.24]]], ['LogBench', 2.7, 2, E, [[-0.95, 0.95, -0.24, 0.24]]], ['LogBench', 0, -0.9, 0, [[-0.95, 0.95, -0.24, 0.24]]],
    ['MemoryTable', -9.6, -0.9, 0.4, [[-0.68, 0.68, -0.68, 0.68], [-0.22, 0.22, -1.2, 1.2]]],
    ['TeaTable', 4.6, -7.4, -0.4, [[-0.8, 0.82, -0.45, 0.5]]],
    ['MarketCart', 11.3, 7.6, -0.5, [[-0.7, 0.7, -0.95, 0.85]]],
    ['MarketCrates', 9.6, -5.5, 0.3, [[-1.05, 1, -0.7, 0.5]]], ['MarketCrates', 9.9, 6.9, 2.4, [[-1.05, 1, -0.7, 0.5]]],
    ['NoticeBoard', 3.6, 10.6, E, [[-1.2, 1.2, -0.14, 0.34]]]
];
// Mastros em volta da praça; as luzes vão de um para o outro, na ordem (o null deixa um vão).
const POSTS = [[-1.8, -5.9], [2.3, -5.4], [6.2, -5.5], [7.3, 7], [2, 8.8], [-1.9, 9], [-5.3, 6.4], [-7.1, 1.9]];
const CORDS = [[0, 1], [1, 2], [3, 4], [4, 5], [5, 6], [6, 7]];
const CORD_HIGH = 3.5, SAG = 0.62;

// Caminhos de terra até cada porta.
export const TOWN_ROADS = [
    [[0, 18.6], [0, 8], 2.4],              // portão → praça
    [[0, -3.8], [0, -6.2], 2.4],           // → estalagem
    [[7.2, -4.5], [7.2, 6.5], 3.4],        // chão da feira
    [[-3.1, 7.6], [-6.6, 14.4], 1.9],      // → píer
    [[-5.8, 4.4], [-10.9, 5.3], 1.8],      // → ferraria
    [[-6.2, 1], [-9.4, -2.6], [-12.9, -5], 1.8], // → jogo da memória e padaria
    [[-5, -8], [-8.5, -9.1], 1.7],         // → floricultura
    [[5.6, -3], [10.2, -9.9], 1.7],        // → torre do sino
    [[8.8, -1.4], [13.6, -1.5], 1.5],      // feira → moinho
    [[9, 8.4], [12, 11.3], 1.5]            // feira → estábulo
].map(road => ({ line: road.slice(0, -1), w: road.at(-1) }));

const SIGNS = [ // [x, z, giro, linhas, cor]
    [-7.5, -8.3, 0.5, ['FLORICULTURA', 'da Lina'], '#6b3fa0'],
    [-11.9, -6.6, 1.2, ['PADARIA', 'do Téo'], '#a8481c'],
    [-10.2, 3.7, 1.3, ['FERRARIA', 'do Ivo'], '#33455f'],
    [2.7, -6.5, -0.2, ['ESTALAGEM', 'Trio da Colheita'], '#9c2f2a'],
    [-7.7, 10.9, 0.5, ['PÍER', 'Pescaria'], '#1f6f8f'],
    [-8, -1.2, 0.9, ['MEMÓRIA', 'Jogo a dois'], '#9c2f2a']
];

const near = (px, pz, [[ax, az], [bx, bz]]) => {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - ax - dx * t, pz - az - dz * t);
};

// assets: { town(nome), plaza(nome), extras }. photo: centro do palco. keep: lugares [x, z, r] que ficam livres de mato.
export function buildTown({ group, assets, colliders, origin, photo, half, keep }) {
    const blocks = [], solid = new THREE.MeshBasicMaterial({ visible: false });
    const local = (x, z, rot, lx, lz) => [x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot)];
    const put = (name, x, z, rotY = 0, shapes = [], parent = group, y = 0) => {
        const model = assets.town(name) || assets.plaza(name);
        if (!model) return null;
        const prop = makeProp(model, { x, z, scale: 1, rotY });
        prop.position.y = y;
        prop.traverse(o => { if (o.isMesh) { o.userData.thing = o.userData.seeThrough = true; if (o.material.name === 'glass') o.userData.glass = true; } });
        parent.add(prop);
        // tall: tapa a vista da câmera nas conversas (vila-moradores.js).
        if (typeof shapes === 'number') { colliders.push({ type: 'circle', x: origin.x + x, z: origin.z + z, r: shapes, tall: true }); blocks.push([x, z, shapes + 0.5]); return prop; }
        shapes.forEach(([x0, x1, z0, z1, high]) => {
            const [cx, cz] = local(x, z, rotY, (x0 + x1) / 2, (z0 + z1) / 2), hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
            colliders.push({ type: 'turned', x: origin.x + cx, z: origin.z + cz, hx, hz, rot: rotY, tall: !!high || shapes === STALL });
            blocks.push([cx, cz, Math.hypot(hx, hz) + 0.35]);
            if (!high) return;
            const wall = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, high, hz * 2), solid); // não aparece: só a câmera para nela
            wall.position.set(cx, high / 2, cz); wall.rotation.y = rotY;
            group.add(wall);
        });
        return prop;
    };
    const props = PLACES.map(place => [place, put(...place)]);
    const of = name => props.find(([[id]]) => id === name)?.[1];
    thing('Well', { x: 4.6, z: -4, rotY: -0.5, group });
    colliders.push({ type: 'circle', x: origin.x + 4.6, z: origin.z - 4, r: 0.82, tall: true }); blocks.push([4.6, -4, 1.4]);

    // Mural: o título na cortiça, em cima dos papéis.
    const title = paintedText(1.1, 0.24, 260, (g, w, h) => { fitLine(g, 'Mural da vila', 46, w * 0.96, 800, "Georgia, 'Times New Roman', serif"); g.fillStyle = '#5a2c1c'; g.fillText('Mural da vila', w / 2, h * 0.54); });
    title.position.set(0, 2.05, 0.045);
    of('NoticeBoard')?.add(title);

    // Torre: o relógio marca a hora do jogo e o sino balança quando toca.
    const tower = of('BellTower'), { clock = [0, 5.25, 1.36], bell = [0, 8.53, 0], millHub = [0, 6.88, 1.95] } = assets.extras || {};
    const part = (name, parent, [x, y, z]) => parent && put(name, x, z, 0, [], parent, y);
    const hourHand = part('TowerHour', tower, clock), minuteHand = part('TowerMinute', tower, [clock[0], clock[1], clock[2] + 0.03]), tolling = part('TowerBell', tower, bell);
    const sails = part('MillSails', of('Mill'), millHub);

    // Cantinho de fotos: o banquinho só aparece na pose sentada (a altura e o lugar vêm do personagem).
    put('PhotoStage', photo.x, photo.z, 0, [[-2.45, 2.45, -0.45, 1.8], [-2.1, 2.1, -0.38, -0.24, 2.9]]);
    const name = paintedText(2.3, 0.36, 200, (g, w, h) => {
        g.font = "800 62px Georgia, 'Times New Roman', serif"; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(255,250,242,.92)'; g.fillStyle = '#b3242f';
        g.strokeText('Akai Ville', w / 2, h * 0.54); g.fillText('Akai Ville', w / 2, h * 0.54);
    });
    name.position.set(photo.x, 2.36, photo.z - 0.255);
    group.add(name);
    const stool = new THREE.Group();
    stool.visible = false; stool.position.set(0, photo.y, photo.stand);
    const corner = new THREE.Group();
    corner.position.set(photo.x, 0, photo.z); corner.add(stool); group.add(corner);
    put('PhotoStool', 0, 0, 0, [], stool);

    // Luzes em volta da praça.
    const many = (id, items) => {
        const model = assets.town(id);
        if (model) things(model, items, group);
    };
    POSTS.forEach(([x, z]) => { colliders.push({ type: 'circle', x: origin.x + x, z: origin.z + z, r: 0.24, tall: true }); blocks.push([x, z, 0.6]); });
    many('FestoonPost', POSTS.map(([x, z], i) => ({ x, z, rotY: i * 0.8 })));
    const cords = [], bulbs = [];
    CORDS.forEach(([a, b]) => {
        const [ax, az] = POSTS[a], [bx, bz] = POSTS[b], long = Math.hypot(bx - ax, bz - az), n = Math.round(long / 0.62);
        cords.push({ x: ax, y: CORD_HIGH, z: az, rotY: -Math.atan2(bz - az, bx - ax), long });
        for (let i = 1; i < n; i++) { const t = i / n; bulbs.push({ x: ax + (bx - ax) * t, y: CORD_HIGH - SAG * 4 * t * (1 - t), z: az + (bz - az) * t, rotY: i }); }
    });
    many('FestoonCord', cords); many('FestoonBulb', bulbs);

    SIGNS.forEach(([x, z, rot, lines, color]) => {
        const g = new THREE.Group();
        g.position.set(x, 0, z); g.rotation.y = rot; g.scale.setScalar(0.92);
        addSign(g, 0, 0, lines, color);
        group.add(g);
        colliders.push({ type: 'turned', x: origin.x + x, z: origin.z + z, hx: 0.56, hz: 0.1, rot, tall: true }); blocks.push([x, z, 0.9]);
    });

    // Mato, flores e árvores no que sobrou de gramado.
    let seed = 2026;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const free = (x, z, room) => Math.hypot(x - FIRE.x, z - FIRE.z) > 6.8 + room
        && Math.hypot(x + 11, z - 15) > 5 + room
        && TOWN_ROADS.every(r => r.line.slice(1).every((p, i) => near(x, z, [r.line[i], p]) > r.w / 2 + room))
        && near(x, z, [[-5, -7], [-5, -15]]) > 0.95 + room && near(x, z, [[-5, -15], [0, -21]]) > 0.95 + room
        && blocks.every(([bx, bz, r]) => Math.hypot(x - bx, z - bz) > r + room)
        && keep.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r + room);
    const scatter = (count, room, names, scale, collide = 0) => {
        const lots = new Map(names.map(id => [id, []]));
        for (let i = 0, tries = 0; i < count && tries < count * 40; tries++) {
            const x = (rand() - 0.5) * 2 * (half - 5.4), z = (rand() - 0.5) * 2 * (half - 5.4);
            if (z > 17.4 - room || !free(x, z, room)) continue;
            lots.get(names[Math.floor(rand() * names.length)]).push({ x, z, rotY: rand() * 6, scale: scale * (0.85 + rand() * 0.35) });
            if (collide) { colliders.push({ type: 'circle', x: origin.x + x, z: origin.z + z, r: collide, tall: room > 1 }); blocks.push([x, z, collide * 3]); }
            i++;
        }
        lots.forEach((items, id) => things(id, items, group));
    };
    scatter(7, 1.5, ['CommonTree_1', 'CommonTree_4', 'CommonTree_5'], 1, 0.34);
    scatter(16, 0.6, ['Bush_Common_Flowers', 'Bush_Common'], 0.9, 0.42);
    scatter(34, 0.25, ['Flower_3_Group', 'Flower_4_Group'], 1);
    scatter(8, 0.35, ['Pebble_Round_1', 'Rock_Medium_2', 'Mushroom_Common'], 0.6);
    scatter(170, 0.12, ['Grass_1', 'Grass_2'], 1);

    // Fogo da praça e da forja, e fumaça das chaminés.
    const [fx, fz] = local(-13, 6.1, W, -2.15, -0.79), chimney = (x, z, rot, [lx, y, lz]) => { const [cx, cz] = local(x, z, rot, lx, lz); return [cx, y, cz]; };
    const flames = createFlames(group, [{ x: FIRE.x, y: 0.1, z: FIRE.z }, { x: fx, y: 0.9, z: fz, scale: 0.42 }]);
    const smoke = createSmoke(group, [chimney(0, -10, 0, [2.27, 6.3, -1.65]), chimney(-15.2, -3.8, W, [-2.74, 5.25, -0.35]), chimney(-13, 6.1, W, [-2.15, 4, -0.85])]);

    let toll = 0, shownMinute = '';
    return {
        photoStool: stool,
        ring: () => { toll = 6.5; },
        update(dt, seconds, night, now) {
            flames.update(seconds); smoke.update(seconds, night);
            if (sails) sails.rotation.z -= dt * 0.42;
            const label = recantoClockLabel(now);
            if (label !== shownMinute) {
                shownMinute = label;
                const [h, m] = label.split(':').map(Number);
                if (hourHand) hourHand.rotation.z = -((h % 12) + m / 60) / 12 * Math.PI * 2;
                if (minuteHand) minuteHand.rotation.z = -m / 60 * Math.PI * 2;
            }
            if (!tolling) return;
            toll = Math.max(0, toll - dt);
            tolling.rotation.x = Math.sin((6.5 - toll) * 4.6) * 0.5 * Math.min(1, toll / 4);
        },
        dispose() { flames.dispose(); smoke.dispose(); solid.dispose(); }
    };
}
