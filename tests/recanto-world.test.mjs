import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RECANTO_CROP_IDS } from '../shared/recanto.js';
import { RECANTO_ANIMAL_IDS } from '../shared/recanto-animals.js';
import { RECANTO_GARDEN_DECOR } from '../shared/recanto-garden.js';
import { RECANTO_TREE_IDS } from '../shared/recanto-perks.js';
import { FARM_CORE, FARM_HALF, VILLAGE_HALF, outskirts } from '../src/recanto/outskirts.js';
import { FARM_PIER, VILLAGE_PIER, pierHeight, pierStep } from '../src/recanto/pier.js';

const read = file => readFileSync(new URL('../public/recanto/' + file, import.meta.url));
function pack(name) {
    const bytes = read('models/' + name + '.glb');
    assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const doc = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
    const nodes = new Set(doc.scenes[doc.scene ?? 0].nodes.map(i => doc.nodes[i].name));
    return { doc, nodes };
}

test('cenário do Blender inclui a fazenda e as peças móveis', () => {
    const { nodes } = pack('farm');
    for (const name of ['Barn', 'Shop', 'ChickenCoop', 'Silo', 'Windmill', 'WindmillSails', 'WaterTower',
        'OpenBarn', 'Well', 'Lamp', 'LakeBench', 'Pier', 'Rowboat', 'FencePost', 'FenceRail', 'Sign', 'Stake',
        'StakeRope', 'SellBox', 'Exchange', 'Coin', 'Mailbox', 'MailFlag', 'NoteBoard', 'Portal', 'VilaGate',
        'WorkPad', 'Batedeira', 'BatedeiraSpin', 'Queijeira', 'QueijeiraSpin', 'Tear', 'TearSlide',
        'ToolBench', 'Sprinkler', 'SprinklerHead', 'Greenhouse', 'Soil']) assert.ok(nodes.has(name), name);
});

test('quintal, pomar e vegetação usam modelos existentes com atributos de estação', () => {
    const { nodes, doc } = pack('nature');
    for (const def of Object.values(RECANTO_GARDEN_DECOR)) assert.ok(nodes.has(def.model), def.model);
    for (const id of RECANTO_TREE_IDS) {
        assert.ok(nodes.has('Orchard_' + id), id);
        assert.ok(nodes.has('Fruits_' + id), id);
    }
    for (const name of ['Grass_1', 'Grass_2', 'Lily', 'Reeds']) assert.ok(nodes.has(name), name);
    const leaves = doc.meshes.flatMap(m => m.primitives).filter(p => doc.materials[p.material].name === 'leaf');
    assert.ok(leaves.length > 0);
    for (const { attributes: a } of leaves) assert.equal(doc.accessors[a._LEAF].count, doc.accessors[a.POSITION].count);
    for (const name of ['grass', 'earth', 'cobble']) assert.equal(read('textures/' + name + '.webp').toString('ascii', 8, 12), 'WEBP');
});

test('cada cultura tem os quatro estágios de crescimento', () => {
    const { nodes } = pack('crops');
    for (const id of RECANTO_CROP_IDS) for (const stage of [1, 2, 3, 4]) assert.ok(nodes.has(`${id}_${stage}`), `${id}_${stage}`);
    assert.equal(nodes.size, RECANTO_CROP_IDS.length * 4);
});

test('cada animal tem malha, juntas e os ossos que os movimentos usam', () => {
    const { nodes, doc } = pack('animals');
    const { rigs } = doc.scenes[doc.scene ?? 0].extras;
    for (const id of RECANTO_ANIMAL_IDS) {
        assert.ok(nodes.has(id), id);
        const names = rigs[id].map(([name]) => name);
        for (const bone of ['Body', 'Neck', 'Head', 'Eyes', 'Tail']) assert.ok(names.includes(bone), `${id} ${bone}`);
        rigs[id].forEach(([, parent], i) => assert.ok(parent < i, `${id}: o pai vem antes`));
        const [{ attributes: a }] = doc.meshes[doc.nodes.find(n => n.name === `${id}/detail`).mesh].primitives;
        assert.equal(doc.accessors[a._BONES].count, doc.accessors[a.POSITION].count);
    }
});

test('os dois píeres dão apoio sobre as tábuas e terminam antes da água aberta', () => {
    for (const p of [FARM_PIER, VILLAGE_PIER]) {
        const at = (dx, dz) => pierHeight(p, p.x + dx * p.scale, p.z + dz * p.scale);
        assert.equal(at(0, 0), 0.155 * p.scale);
        assert.ok(at(1.2, 0) > 0 && at(1.2, 0) < at(0, 0));
        for (const [x, z] of [[1.5, 0], [-1.3, 0], [0, -0.5], [0, 0.5]]) assert.equal(at(x, z), 0);
    }
});

test('andar no píer para nas cordas e permite voltar à margem', () => {
    for (const p of [FARM_PIER, VILLAGE_PIER]) {
        const end = pierStep(p, p.x, p.z, -2, 1);
        assert.ok(pierHeight(p, end.x, end.z) > 0);
        const shore = pierStep(p, end.x, end.z, 4, 0);
        assert.equal(pierHeight(p, shore.x, shore.z), 0);
    }
});

test('expansão mantém o quintal e deixa as trilhas livres', () => {
    assert.equal(FARM_CORE, 23);
    for (const village of [false, true]) {
        const { shapes, trees, lamps } = outskirts(village);
        const line = shapes[0].line;
        assert.deepEqual(line[0], line.at(-1));
        for (const [x, z] of line) {
            const edge = Math.max(Math.abs(x), Math.abs(z));
            assert.ok(edge < (village ? VILLAGE_HALF : FARM_HALF));
            assert.ok(edge > (village ? 19 : FARM_CORE));
            for (const p of [...trees, ...lamps]) assert.ok(Math.hypot(p.x - x, p.z - z) > 1.2);
        }
    }
});

test('primeira rua de Akai Ville inclui a estalagem e as três barracas', () => {
    const { nodes } = pack('plaza');
    for (const id of ['AkaiInn', 'Harvest', 'Grove', 'Sunrise']) assert.ok(nodes.has(id), id);
});

test('vila do Blender traz os prédios, a praça e as peças que se mexem', () => {
    const { nodes, doc } = pack('town');
    for (const id of ['FlowerShop', 'Bakery', 'Forge', 'BellTower', 'TowerBell', 'TowerHour', 'TowerMinute', 'Mill', 'MillSails',
        'Stable', 'Gazebo', 'FirePit', 'LogBench', 'TeaTable', 'MemoryTable', 'MarketCart', 'MarketCrates', 'FestoonPost',
        'FestoonCord', 'FestoonBulb', 'NoticeBoard', 'PhotoStage', 'PhotoStool']) assert.ok(nodes.has(id), id);
    // Onde encaixam os ponteiros do relógio, o sino e as pás (src/recanto/town.js).
    const { extras } = doc.scenes[doc.scene ?? 0];
    for (const id of ['clock', 'bell', 'millHub']) assert.equal(extras[id].length, 3, id);
});
