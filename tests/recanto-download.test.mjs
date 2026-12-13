import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { skinManifest } from '../scripts/skin-assets.mjs';
import { skinBytes } from '../src/recanto/skin-download.js';
import { RECANTO_SKINS } from '../shared/recanto-skins.js';

const name = 'skin-knight.glb';
const model = readFileSync('public/recanto/models/elo/' + name);
const config = skinManifest(false);

test('manifesto inclui exatamente os arquivos do catálogo, compartilhados entre corpos', () => {
    const names = new Set(Object.values(RECANTO_SKINS).map(s => 'skin-' + s.file + '.glb'));
    assert.deepEqual(new Set(Object.keys(config.hashes)), names);
    assert.equal(config.remote, '');
});

test('download só guarda o modelo íntegro, aceita nova tentativa e reabre offline', async t => {
    const store = new Map();
    const network = globalThis.fetch;
    const cache = {
        match: key => store.get(key)?.clone(),
        put: (key, response) => store.set(key, response),
        delete: key => store.delete(key)
    };
    globalThis.document = { baseURI: 'https://localhost/' };
    globalThis.caches = { open: async () => cache };
    t.after(() => { globalThis.fetch = network; delete globalThis.document; delete globalThis.caches; });
    const remote = 'https://example.test/revision/';
    const load = () => skinBytes(name, 'local', { ...config, remote });
    globalThis.fetch = () => Promise.resolve(new Response('não encontrado', { status: 404 }));
    await assert.rejects(load, /404/);
    const bad = Buffer.from(model);
    bad[bad.length - 1] ^= 1;
    globalThis.fetch = () => Promise.resolve(new Response(bad));
    await assert.rejects(load, /incompleto/);
    assert.equal(store.size, 0);
    let requests = 0;
    globalThis.fetch = async (url, opts) => {
        assert.equal(url, remote + name);
        assert.equal(opts.credentials, 'omit');
        requests++;
        return new Response(model);
    };
    assert.deepEqual(Buffer.from(await load()), model);
    assert.equal(store.size, 1);
    const [key] = store.keys();
    store.set(key, new Response(bad));
    await load();
    assert.equal(requests, 2);
    globalThis.fetch = () => { throw Error('Offline'); };
    assert.deepEqual(Buffer.from(await load()), model);
    await assert.rejects(skinBytes('skin-falsa.glb', 'local', config), /catálogo/);
    await assert.rejects(skinBytes(name, 'local', { hashes: { [name]: 'outra-versao' } }), /Offline/);
});

test('sem cache persistente a prévia da web ainda abre', async t => {
    const original = globalThis.fetch;
    globalThis.document = { baseURI: 'https://localhost/' };
    t.after(() => { globalThis.fetch = original; delete globalThis.document; });
    globalThis.fetch = async url => {
        assert.equal(url, name + '?v=' + config.hashes[name]);
        return new Response(model);
    };
    assert.deepEqual(Buffer.from(await skinBytes(name, name, config)), model);
});
