import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8')
    .replace('__ELO_SW_CACHE__', '"elo-teste"').replace('__ELO_SW_CORE__', '[]');

// Service Worker de mentira: um cache em memória e uma rede que conta os pedidos.
function boot(network) {
    const store = new Map(), handlers = {}, asked = [];
    const key = k => new URL(k.url || k, 'https://elo.test/').href;
    const cache = { put: async (k, r) => { store.set(key(k), r); }, addAll: async () => {} };
    const messaging = { onBackgroundMessage() {} };
    runInNewContext(source, {
        URL, Promise, console,
        self: { location: { origin: 'https://elo.test' }, addEventListener: (type, fn) => { handlers[type] = fn; } },
        caches: { open: async () => cache, match: async k => store.get(key(k)), keys: async () => [] },
        fetch: async request => { asked.push(key(request)); return network(key(request)); },
        importScripts() {}, firebase: { initializeApp() {}, messaging: () => messaging }
    });
    const get = async (path, mode = 'no-cors') => {
        let answer;
        handlers.fetch({ request: { method: 'GET', url: key(path), mode }, respondWith: value => { answer = value; } });
        const response = await answer;
        await new Promise(resolve => setImmediate(resolve));
        return response;
    };
    return { get, store, asked };
}
const reply = (status = 200) => ({ ok: status < 400, status, clone() { return this; } });

test('os arquivos do app com hash só são baixados uma vez', async () => {
    const sw = boot(() => reply());
    for (let i = 0; i < 3; i++) assert.equal((await sw.get('/assets/index-BjdsjRJ2.js')).status, 200);
    await sw.get('/assets/index-2cBph5ni.css');
    assert.equal(sw.asked.length, 2);
});

test('a página sempre busca a versão nova, e abre sem internet', async () => {
    let online = true;
    const sw = boot(() => { if (!online) throw new Error('sem rede'); return reply(); });
    await sw.get('/', 'navigate');
    await sw.get('/', 'navigate');
    assert.equal(sw.asked.length, 2);
    online = false;
    assert.equal((await sw.get('/', 'navigate')).status, 200);
});

test('uma resposta de erro não fica guardada', async () => {
    let status = 404;
    const sw = boot(() => reply(status));
    await sw.get('/assets/index-BjdsjRJ2.js');
    await sw.get('/', 'navigate');
    assert.equal(sw.store.size, 0);
    status = 200;
    assert.equal((await sw.get('/assets/index-BjdsjRJ2.js')).status, 200);
});
