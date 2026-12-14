// Skins do Recanto: catálogo × arquivos, loja da semana e montagem do personagem.
import test from 'node:test';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { BONES } from '../scripts/characters/rig.mjs';
import { PAINTED, paintedFile } from '../scripts/characters/painted.mjs';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { RECANTO_SKINS, RECANTO_SKIN_GROUPS, RECANTO_SKIN_IDS, RECANTO_SKIN_OFFERS, RECANTO_SKIN_RARITIES, recantoShopDaysLeft, recantoSkinBackInDays, recantoSkinOffers, recantoSkinRarity, recantoSkinsFor } from '../shared/recanto-skins.js';
import { RECANTO_VILLAGER_IDS } from '../shared/recanto-vila.js';
import { cleanWear } from '../src/recanto/farm-model.js';
import { choosePieces } from '../src/recanto/character-elo.js';

const WEEK = 7 * 86_400_000, NOW = Date.UTC(2026, 11, 12, 15);

test('toda skin tem modelo, miniatura, grupo e preço, e nada sobra nas pastas', () => {
    const models = new Set(), photos = new Set();
    for (const id of RECANTO_SKIN_IDS) {
        const skin = RECANTO_SKINS[id];
        models.add(`skin-${skin.file}.glb`); photos.add(`${id}.webp`);
        assert.ok(existsSync(`public/recanto/models/elo/skin-${skin.file}.glb`), `modelo de ${id}`);
        assert.ok(existsSync(`public/recanto/skins/${id}.webp`), `miniatura de ${id}`);
        assert.ok(RECANTO_SKIN_GROUPS[skin.group], `grupo de ${id}`);
        assert.ok(skin.name && skin.emoji && Number.isInteger(skin.price) && skin.price > 0, `dados de ${id}`);
    }
    assert.deepEqual(readdirSync('public/recanto/models/elo').filter(f => f.startsWith('skin-') && !models.has(f)), []);
    assert.deepEqual(readdirSync('public/recanto/skins').filter(f => !photos.has(f)), []);
});

test('as skins compradas antes do catálogo novo continuam valendo', () => {
    const old = ['m-king', 'm-spacesuit', 'm-swat', 'm-farmer', 'm-casual-hoodie', 'm-suit', 'm-worker', 'm-beach', 'm-adventurer', 'm-punk',
        'f-formal', 'f-medieval', 'f-witch', 'f-scifi', 'f-soldier', 'f-suit', 'f-worker', 'f-adventurer', 'f-punk'];
    old.forEach(id => assert.ok(RECANTO_SKINS[id], id));
});

test('loja da semana: mesmos temas para os dois corpos, sem repetir, e todos voltam', () => {
    const seen = new Set(), theme = id => RECANTO_SKINS[id].theme, total = recantoSkinsFor('m').length;
    for (let w = 0; w < total; w++) {
        const m = recantoSkinOffers('m', NOW + w * WEEK), f = recantoSkinOffers('f', NOW + w * WEEK);
        assert.equal(new Set(m).size, RECANTO_SKIN_OFFERS);
        assert.deepEqual(m.map(theme), f.map(theme));
        m.forEach(id => seen.add(theme(id)));
    }
    assert.equal(seen.size, total);
});

test('o prazo para voltar bate com a loja', () => {
    const offers = recantoSkinOffers('f', NOW);
    for (const id of recantoSkinsFor('f')) {
        const days = recantoSkinBackInDays(id, NOW);
        assert.equal(days === 0, offers.includes(id), id);
        if (days) assert.ok(recantoSkinOffers('f', NOW + days * 86_400_000).includes(id) && days >= recantoShopDaysLeft(NOW), id);
    }
});

// Arquivos pedidos para montar um personagem; `extras` e `broken` imitam os modelos.
const build = async (look, { extras = {}, broken = [] } = {}) => {
    const files = [];
    const load = async file => {
        if (broken.some(name => file.endsWith(name))) throw new Error('sem internet');
        files.push(file.replace('elo/', ''));
        return { scene: { updateMatrixWorld() {}, traverse() {}, userData: { tones: [], ...extras[file.replace('elo/', '')] } } };
    };
    await choosePieces({ body: 'm', hair: 'short', top: 'tshirt', ...look }, load);
    return files.sort();
};

test('personagem: sem skin, com uma parte só e com a skin inteira', async () => {
    // As peças ficam guardadas entre montagens: cada caso usa arquivos que os anteriores não pediram.
    assert.deepEqual(await build({}), ['head-short', 'm-tshirt']);
    assert.deepEqual(await build({ body: 'f', hair: 'long', top: 'dress', wear: { head: '', body: '', legs: '', feet: '' } }), ['f-dress', 'head-long-f']);
    assert.deepEqual(await build({ hair: 'curly', top: 'hoodie', wear: { legs: 'm-shark' } }), ['head-curly', 'm-hoodie', 'skin-shark']);
    assert.deepEqual(await build({ wear: { head: 'm-knight', body: 'm-knight', legs: 'm-knight', feet: 'm-knight' } }, { extras: { 'skin-knight': { base: 'hood' } } }), ['base-hood', 'skin-knight']);
    // Barba comprida dentro de um capuz fechado fica curta; com a roupa do avatar, continua comprida.
    assert.deepEqual(await build({ facialHair: 'beardLong', wear: { head: 'm-panda' } }, { extras: { 'skin-panda': { base: 'hood', painted: true } } }), ['beard-beardLight', 'skin-panda']);
    assert.deepEqual(await build({ facialHair: 'beardLong', hair: 'shag' }), ['beard-beardLong', 'head-shag']);
});

test('personagem: skin que não baixa deixa a roupa e o cabelo do avatar', async () => {
    assert.deepEqual(await build({ hair: 'afro', top: 'sweater', wear: { head: 'm-robot', body: 'm-robot' } }, { broken: ['skin-robot'] }), ['head-afro', 'm-sweater']);
});

test('só veste skin comprada e do próprio corpo', () => {
    assert.deepEqual(cleanWear({ head: 'm-king', body: 'f-witch', legs: 'm-ninja', feet: 'x' }, ['m-king', 'f-witch'], 'm'), { head: 'm-king', body: '', legs: '', feet: '' });
});

test('raridade sai do preço e existe para todas as skins', () => {
    const count = {};
    RECANTO_SKIN_IDS.forEach(id => { const r = recantoSkinRarity(id); assert.ok(RECANTO_SKIN_RARITIES[r], id); count[r] = (count[r] || 0) + 1; });
    assert.deepEqual(Object.keys(count).sort(), Object.keys(RECANTO_SKIN_RARITIES).sort());
    assert.equal(recantoSkinRarity('m-king'), recantoSkinRarity('f-king'));
});

const GLASS = ['spacesuit', 'racer', 'diver', 'cyber', 'robot']; // capacete ou óculos de vidro: uma quinta peça, transparente

test('modelos do Blender têm quatro peças, textura, tons e pesos utilizáveis pelo avatar', async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
    // As skins da loja e a roupa dos moradores da vila.
    const files = new Set([...Object.values(RECANTO_SKINS).map(skin => skin.file), ...RECANTO_VILLAGER_IDS.map(id => `npc-${id}`)]);
    assert.deepEqual(new Set(Object.keys(PAINTED)), files);
    const legs = { L: BONES.map(b => /(Leg|Foot)L$/.test(b)), R: BONES.map(b => /(Leg|Foot)R$/.test(b)) };
    for (const name of files) {
        const root = (await io.read(`public/recanto/models/elo/${paintedFile(name)}.glb`)).getRoot();
        const scene = root.listScenes()[0], { painted, tones, base = '', hides = [] } = scene.getExtras();
        assert.equal(painted, true, name);
        assert.equal(base, PAINTED[name].base || '', name);
        assert.deepEqual(hides, PAINTED[name].hides || [], name);
        const parts = scene.listChildren();
        assert.deepEqual(parts.map(node => node.getName()).sort(), ['body', 'feet', 'legs', 'over', ...(GLASS.includes(name) ? ['visor'] : [])], name);
        for (const node of parts) {
            const part = name + ' ' + node.getName();
            const mesh = node.getMesh().listPrimitives()[0];
            const texture = mesh.getMaterial().getBaseColorTexture();
            assert.equal(texture.getMimeType(), 'image/webp', part);
            const count = mesh.getAttribute('POSITION').getCount();
            assert.ok(count > 2 && mesh.getIndices().getCount() > 0, part);
            assert.ok(mesh.getIndices().getArray().every(i => i < count), part);
            for (const key of ['NORMAL', 'TEXCOORD_0', '_TONE', 'COLOR_0', 'JOINTS_0', 'WEIGHTS_0']) {
                assert.equal(mesh.getAttribute(key).getCount(), count, part + ' ' + key);
            }
            assert.ok(mesh.getAttribute('_TONE').getArray().every(i => i < tones.length), part);
            assert.ok(mesh.getAttribute('JOINTS_0').getArray().every(i => i < BONES.length), part);
            const weights = mesh.getAttribute('WEIGHTS_0'), w = [];
            for (let i = 0; i < count; i++) {
                weights.getElement(i, w);
                if (!(Math.abs(w[0] + w[1] + w[2] + w[3] - 1) < .01)) assert.fail(part + ' sem peso no vértice ' + i);
            }
            // Um triângulo com uma ponta em cada perna vira uma tira esticada quando o boneco anda.
            const joints = mesh.getAttribute('JOINTS_0'), j = [], side = new Int8Array(count);
            for (let i = 0; i < count; i++) {
                weights.getElement(i, w); joints.getElement(i, j);
                const on = bones => j.reduce((sum, bone, k) => sum + (bones[bone] ? w[k] : 0), 0);
                side[i] = on(legs.L) > .9 ? 1 : on(legs.R) > .9 ? -1 : 0;
            }
            const index = mesh.getIndices().getArray();
            for (let i = 0; i < index.length; i += 3) {
                const ends = [side[index[i]], side[index[i + 1]], side[index[i + 2]]];
                if (ends.includes(1) && ends.includes(-1)) assert.fail(part + ' tem uma tira ligando as duas pernas');
            }
        }
    }
});
