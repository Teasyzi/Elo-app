// A árvore, o Nó, a sala e os três momentos em movimento do segredo do Recanto: peso do desenho e o que cada estado mostra.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RECANTO_GARDEN_DECOR_IDS } from '../shared/recanto-garden.js';

const DECOR = RECANTO_GARDEN_DECOR_IDS[0], V3 = (x, y, z) => new THREE.Vector3(x, y, z);

let trees, nos, rooms, finds, clips, scenes;
before(async () => {
    // As texturas são pintadas em canvas: aqui basta um pincel que não faz nada.
    const brush = new Proxy({}, { get: (_, key) => (/Gradient$/.test(String(key)) ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
    globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => brush }) };
    [trees, nos, rooms, finds, clips, scenes] = await Promise.all(['arvore', 'no', 'sala', 'achados', 'momentos', 'cena'].map(name => import(`../src/recanto/segredo-${name}.js`)));
});
after(() => { delete globalThis.document; });

const leaves = () => Array.from({ length: 4 }, () => ({ geometry: new THREE.IcosahedronGeometry(1, 2), map: null }));
const drawn = root => { const list = []; root.traverseVisible(o => { if (o.isMesh || o.isSprite) list.push(o); }); return list; };
const triangles = root => drawn(root).reduce((sum, o) => sum + (o.isSprite ? 2 : (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * (o.count ?? 1)), 0);
const near = (a, b, gap = 0.01) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < gap, `${a} perto de ${b}`));

test('a árvore é leve: poucas chamadas de desenho, dormindo ou acordada', () => {
    const tree = trees.createTree({ leaves: leaves() });
    tree.state({}); assert.ok(drawn(tree.group).length <= 24, `dormindo: ${drawn(tree.group).length}`);
    tree.state({ crown: 1, light: 1, lanterns: 1 }); assert.ok(drawn(tree.group).length <= 28, `acordada: ${drawn(tree.group).length}`);
    assert.ok(triangles(tree.group) < 90000, `${triangles(tree.group)} triângulos`);
});

test('dormindo não tem copa; acordando ela cresce do meio para as pontas', () => {
    const tree = trees.createTree({ leaves: leaves() }), sizes = () => { const m = new THREE.Matrix4(), out = []; tree.crown.children.forEach(mesh => { for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); out.push(m.getMaxScaleOnAxis()); } }); return out; };
    tree.state({}); assert.equal(tree.crown.visible, false);
    tree.state({ crown: 0.5 }); assert.equal(tree.crown.visible, true);
    const half = sizes(); assert.ok(Math.min(...half) < 0.05 && Math.max(...half) > 0.5);
    tree.state({ crown: 1 }); assert.ok(Math.min(...sizes()) > 0.5);
});

test('a copa abre uma janela para quem está atrás dela, menos quando a câmera é a da história', () => {
    const scene = new THREE.Scene(), set = scenes.createSecretScene({ scene });
    set.build({ leaves: leaves(), plant() {} }); set.rest('acordada');
    const paint = set.tree.crown.children[0].material, shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    paint.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /vAt = /); assert.match(shader.fragmentShader, /uFocus - cameraPosition[^]*discard/);
    const open = shader.uniforms.uOpen, run = s => { for (let i = 0; i < s * 20; i++) set.update(0.05, i * 0.05); };
    run(1); assert.equal(open.value, 1);
    set.pose('door', { cut: true }); run(1); assert.equal(open.value, 0);
});

test('a porta abre, os olhos aparecem no lugar da cruz da janela e o laço some ao abrir', () => {
    const tree = trees.createTree({ leaves: leaves() });
    tree.door(0); tree.eyes(true); assert.equal(tree.parts.eyes.visible, true); assert.equal(tree.parts.cross.visible, false);
    tree.eyes(false); assert.equal(tree.parts.cross.visible, true);
    tree.bow(0.5); assert.equal(tree.parts.bow.visible, true);
    tree.door(1); assert.ok(tree.parts.hinge.rotation.y < -1.8); assert.equal(tree.parts.bow.visible, false);
    tree.door(0); assert.equal(tree.parts.bow.visible, true);
});

test('o Nó é leve, pisca e tem o fio cortado à vista', () => {
    const no = nos.createNo();
    assert.ok(drawn(no.group).length <= 9, String(drawn(no.group).length));
    const open = drawn(no.group).length; no.blink(true); assert.ok(drawn(no.group).length < open); no.blink(false);
    assert.equal(drawn(no.group).length, open);
    assert.ok(new THREE.Box3().setFromObject(no.group).max.x > 0.8, 'a ponta cortada arrasta para o lado');
});

test('a sala tem um fio aceso para cada casal, o fio cortado e a tesoura com a marca', () => {
    const room = rooms.createRoom();
    assert.ok(drawn(room.group).length <= 32, String(drawn(room.group).length));
    ['threads', 'cut', 'scissors'].forEach(name => assert.equal(room.points[name].length, 3, name));
    room.look('scissors'); const close = room.lights.map(l => l.intensity); room.look(''); assert.ok(close[1] < room.lights[1].intensity, 'de perto a luz baixa');
});

test('as surpresas do dia são três, e a estrela esfria quando molha', () => {
    const star = finds.createStar(), bottle = finds.createBottle();
    assert.ok(drawn(bottle.group).length <= 5);
    star.cool(0); const hot = star.pool.material.opacity; star.cool(1); assert.ok(star.pool.material.opacity < hot);
    star.group.traverse(o => assert.ok(!o.isLight, 'uma luz a mais faz o jogo refazer todos os materiais na hora em que ela aparece'));
});

// ---------- Fio e momentos em movimento ----------
test('o fio sai da plantação e termina embaixo da porta', () => {
    near(clips.THREAD.getPointAt(0).toArray(), [3.3, 0.035, 4.6]);
    const end = clips.THREAD.getPointAt(1); assert.ok(Math.hypot(end.x - clips.TREE.x, end.z - (clips.TREE.z + 1.8)) < 0.1);
    for (let i = 0; i <= 40; i++) assert.ok(clips.THREAD.getPointAt(i / 40).y > 0);
});

test('os três momentos começam e terminam onde o desenho manda', () => {
    const { open, spark, wake } = clips.CLIPS;
    near(open.at(0).from, [13.9, 1.9, -5.2]); near(open.at(open.seconds).from, [3, 8.8, 15.6]); near(open.at(open.seconds).to, [3, 0, 6]);
    near(spark.at(0).from, [3, 8.8, 15.6]); near(spark.at(spark.seconds).from, [13.9, 1.75, -4.35]);
    near(wake.at(wake.seconds).from, [13.1, 3.1, 3.4]);
    assert.ok(open.at(0.3).tree.light > 0.5, 'a janela pisca no começo'); assert.equal(open.at(3).tree.light, 0);
    assert.equal(spark.at(1).run > 0 && spark.at(1).run < 1, true); assert.ok(spark.at(4).tree.light > 0.9);
    assert.equal(wake.at(1).tree.crown, 0); assert.equal(wake.at(5).tree.crown, 1);
    assert.deepEqual(spark.knocks, [4.1, 4.45, 4.8]);
    assert.equal(clips.shake(4, spark.knocks), 0); assert.notEqual(clips.shake(4.12, spark.knocks), 0);
});

test('num celular em pé, a câmera recua para a porta caber inteira', () => {
    const wide = clips.poseFor({ from: [13.9, 1.75, -4.35], to: [14.2, 1.42, -8.8], fov: 38 }, 16 / 9), tall = clips.poseFor({ from: [13.9, 1.75, -4.35], to: [14.2, 1.42, -8.8], fov: 38 }, 375 / 812);
    assert.equal(wide.fov, 38); assert.ok(tall.fov > 45);
});

// ---------- A cena dentro do jogo ----------
const stage = () => {
    const scene = new THREE.Scene(), colliders = [], planted = [], camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 90);
    const set = scenes.createSecretScene({ scene, colliders });
    set.build({ leaves: leaves(), plant: (name, items) => planted.push(name) });
    camera.position.set(0, 10, 10); camera.lookAt(0, 0, 0);
    return { scene, colliders, planted, camera, set, run(seconds, step = 0.05) { for (let t = 0; t < seconds; t += step) { set.update(step, t); set.film(camera, step); } } };
};

test('a árvore entra na fazenda com o bosque atrás e um lugar só onde ninguém passa', () => {
    const { set, colliders, planted } = stage();
    near([set.tree.group.position.x, set.tree.group.position.z], [clips.TREE.x, clips.TREE.z]);
    assert.ok(colliders.some(c => c.type === 'circle' && c.x === clips.TREE.x && c.z === clips.TREE.z && c.r === trees.TREE_RADIUS));
    assert.ok(planted.length >= 8, 'o bosque');
});

test('cada momento da história deixa a árvore do seu jeito', () => {
    const { set, run } = stage(), { parts, crown, lights } = set.tree;
    set.rest('dorme'); run(0.2); assert.equal(crown.visible, false); assert.equal(parts.bow.visible, true); assert.ok(Math.abs(parts.hinge.rotation.y) < 0.001); assert.equal(lights.pink.intensity, 0);
    const asleep = lights.door.intensity;
    set.rest('bate'); run(0.2); assert.ok(lights.door.intensity > asleep + 2);
    set.rest('aberta'); run(0.2); assert.ok(parts.hinge.rotation.y < -1.8); assert.equal(parts.bow.visible, false); assert.equal(crown.visible, false);
    set.rest('acordada'); run(0.2); assert.equal(crown.visible, true); assert.ok(lights.pink.intensity > 1);
});

test('o número de luzes não muda na história: mudar faria o jogo travar para refazer as pinturas', () => {
    const { scene, set, run } = stage(), portal = new THREE.PointLight(), lit = () => { let n = 0; scene.traverseVisible(o => { if (o.isPointLight) n++; }); return n; };
    scene.add(portal);
    set.rest('dorme'); run(0.2); const n = lit();
    for (const name of ['bate', 'aberta', 'acordada']) { set.rest(name); run(0.2); assert.equal(lit(), n, name); }
    set.enter(true); run(0.2); assert.equal(lit(), n, 'dentro da árvore'); assert.ok(set.room.lights.every(l => l.visible));
    set.enter(true); assert.equal(lit(), n);
    set.enter(false); run(0.2); assert.equal(lit(), n, 'de volta à fazenda'); assert.ok(portal.visible && set.tree.lights.door.visible);
});

test('o momento em movimento conta as batidas, segura a última câmera e devolve a do jogo', () => {
    const { set, run, camera } = stage(); let knocks = 0, ends = 0;
    set.rest('dorme');
    set.play('spark', { onKnock: () => knocks++, onEnd: () => ends++ });
    run(1); assert.ok(set.busy); assert.ok(set.dayAt(0.3) > 0.6); assert.equal(knocks, 0);
    run(5.2); assert.equal(knocks, 3); assert.equal(ends, 1);
    near(camera.position.toArray(), clips.POSES.door.from, 0.1);
    set.pose(null); set.rest('bate');
    camera.position.set(0, 10, 10); camera.lookAt(0, 0, 0);
    run(2); camera.position.set(0, 10, 10); set.film(camera, 0.05); near(camera.position.toArray(), [0, 10, 10]); assert.equal(camera.fov, 38); assert.equal(set.dayAt(0.3), 0.3, 'a hora volta a ser a do jogo');
});

test('pular leva direto para o fim, com as batidas que faltavam só uma vez', () => {
    const { set, run, camera } = stage(); let ends = 0;
    set.play('open', { onEnd: () => ends++ }); run(0.5); set.skip(); assert.equal(ends, 1);
    set.film(camera, 0.05); near(camera.position.toArray(), clips.CLIPS.open.at(6).from, 0.1);
    set.skip(); assert.equal(ends, 1);
});

test('cada pé colhido manda uma faísca pelo fio, e ela some ao chegar', () => {
    const { set, run } = stage();
    set.spark(); run(0.4); assert.ok(set.sparks.some(s => s.visible));
    run(3); assert.ok(set.sparks.every(s => !s.visible));
});

test('o Nó aparece onde a história manda e a sala só existe com alguém dentro', () => {
    const { set, run } = stage();
    assert.equal(set.no.group.visible, false);
    set.showNo('porta'); run(1); assert.equal(set.no.group.visible, true); near([set.no.group.position.x, set.no.group.position.z], [14.2, -7.55]);
    set.showNo(null); run(1); assert.equal(set.no.group.visible, false);
    assert.equal(set.inside, false); set.enter(true); assert.equal(set.inside, true); assert.equal(set.room.group.visible, true);
    near([set.room.group.position.x, set.room.group.position.z], [clips.ROOM.x, clips.ROOM.z]);
    set.enter(false); assert.equal(set.room.group.visible, false);
});

test('depois da câmera da história, um lugar da cena cai no ponto certo da tela', () => {
    const { set } = stage(), camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 100);
    camera.position.set(0, 12, 20); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    set.pose('door', { cut: true }); set.film(camera, 0.1);
    const [x, y, z] = clips.POSES.door.to, at = new THREE.Vector3(x, y, z).project(camera);
    assert.ok(Math.abs(at.x) < 0.001 && Math.abs(at.y) < 0.001, `${at.x}, ${at.y}`);
});

test('a frente da árvore fica livre: o enfeite que estava lá volta para Guardados, e outro não entra', async () => {
    const { createFarmDecor } = await import('../src/recanto/farm-decor.js');
    const { TREE_AREA } = scenes, box = new THREE.Box3(V3(-0.3, 0, -0.3), V3(0.3, 1, 0.3));
    const el = () => ({ innerHTML: '', insertAdjacentHTML() {}, addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} }, querySelector: () => null, querySelectorAll: () => [] });
    const at = (x, z) => ({ i: DECOR, x: Math.round(x / 0.5), z: Math.round(z / 0.5), r: 0 });
    const save = { garden: { items: [at(13.5, -6.5), at(-10, 8)], stock: {} }, plots: {}, coins: 0 };
    const decor = createFarmDecor({
        scene: new THREE.Scene(), root: { ...el(), querySelector: el }, getSave: () => save, persist() {}, toast() {}, sfx() {},
        makeProp: () => new THREE.Group(), staticMeshes: [], worldGet: () => ({ box, parts: [] }), getColliders: () => [], getFieldRects: () => [], canEdit: () => true, keepClear: [TREE_AREA]
    });
    decor.setWorld();
    assert.equal(decor.clearArea(TREE_AREA), 1);
    assert.deepEqual(save.garden.items, [at(-10, 8)]); assert.equal(save.garden.stock[DECOR], 1);
    assert.equal(decor.clearArea(TREE_AREA), 0);
    assert.equal(decor.validateLive(at(13.5, -6.5)), false); assert.equal(decor.validateLive(at(-14, 8)), true);
});
