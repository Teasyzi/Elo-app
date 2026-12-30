// Avisos do Recanto: no máximo 2 por dia, nenhum entre 22h e 8h, nada para quem está jogando, e a colheita na hora certa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNoticeBoard } from '../src/notices.js';

const HOUR = 3600000, NOON = Date.UTC(2026, 11, 30, 15); // 12:00 em Brasília
// Um quadro de avisos com guarda-volumes de mentira (o do Durable Object), relógio na mão e a lista do que saiu.
function board({ playing = [], refuse = [], farms = {} } = {}) {
  const data = new Map(), sent = [], clock = { now: NOON };
  const storage = {
    get: async key => structuredClone(data.get(key)), put: async (key, value) => { data.set(key, structuredClone(value)); }, delete: async key => data.delete(key),
    alarm: null, setAlarm: async at => { storage.alarm = at; }, deleteAlarm: async () => { storage.alarm = null; }
  };
  const notices = createNoticeBoard({
    storage, now: () => clock.now, playing: uid => playing.includes(uid), farm: async uid => farms[uid] || null,
    send: async notice => { if (refuse.includes(notice.to)) return false; sent.push(notice); return true; }
  });
  // Acorda o quadro na hora marcada, como o Durable Object faz.
  const until = async at => { while (storage.alarm && storage.alarm <= at) { clock.now = storage.alarm; storage.alarm = null; await notices.alarm(); } clock.now = at; };
  return { notices, sent, clock, storage, until, titles: () => sent.map(n => n.title) };
}
const secret = (to, title = 'A árvore acordou') => ({ to, kind: 'segredo', title, body: '...' });

test('de dia o aviso sai na hora; de noite espera as 8h e fica só o mais novo', async () => {
  const b = board();
  await b.notices.add(secret('ana'));
  assert.equal(b.sent.length, 1);
  b.clock.now = NOON + 11 * HOUR; // 23h
  await b.notices.add(secret('ana', 'Beto achou a outra metade'));
  await b.notices.add(secret('ana', 'Beto abriu a porta da árvore'));
  await b.notices.add(secret('beto', 'Ana abriu a porta'));
  assert.equal(b.sent.length, 1, 'nada sai de noite');
  await b.until(NOON + 21 * HOUR);
  assert.deepEqual(b.titles().slice(1), ['Beto abriu a porta da árvore', 'Ana abriu a porta']);
  assert.equal(b.storage.alarm, null);
});

test('o terceiro aviso do dia não sai, e o que a pessoa desligou não conta', async () => {
  const b = board({ refuse: ['beto'] });
  for (const title of ['um', 'dois', 'três']) await b.notices.add(secret('ana', title));
  assert.deepEqual(b.titles(), ['um', 'dois']);
  b.clock.now += 24 * HOUR;
  await b.notices.add(secret('ana', 'quatro'));
  assert.deepEqual(b.titles(), ['um', 'dois', 'quatro']);
  await b.notices.add(secret('beto', 'um'));
  assert.equal(await b.storage.get('avisos:beto'), undefined);
});

test('quem está jogando já vê na tela: não recebe aviso', async () => {
  const b = board({ playing: ['ana'] });
  await b.notices.add(secret('ana')); await b.notices.add(secret('beto'));
  assert.deepEqual(b.sent.map(n => n.to), ['beto']);
});

const ripe = (n, at) => ({ tiles: Object.fromEntries(Array.from({ length: n }, (_, i) => [`${i},0`, { c: 'wheat', w: at - 5 * 60000 }])) });
test('a colheita avisa na hora em que fica pronta, com a conta da fazenda daquele momento', async () => {
  const farms = { ana: ripe(9, NOON + HOUR) }, b = board({ farms });
  await b.notices.harvest('ana', NOON + HOUR);
  assert.equal(b.storage.alarm, NOON + HOUR);
  await b.until(NOON + 2 * HOUR);
  assert.deepEqual(b.sent.map(n => [n.to, n.kind, n.title, n.body]), [['ana', 'colheita', 'Sua colheita está pronta', '9 trigos esperando por você.']]);
  await b.until(NOON + 9 * HOUR);
  assert.equal(b.sent.length, 1, 'avisa uma vez só');
});

test('voltar a jogar desmarca; colher por outro caminho também não avisa; de noite espera as 8h', async () => {
  const farms = { ana: ripe(9, NOON + HOUR), beto: { tiles: {} } }, b = board({ farms });
  await b.notices.harvest('ana', NOON + HOUR); await b.notices.harvest('ana', 0);
  await b.notices.harvest('beto', NOON + HOUR);
  await b.until(NOON + 3 * HOUR);
  assert.deepEqual(b.sent, []);
  await b.notices.harvest('ana', NOON + 12 * HOUR); // meia-noite
  assert.equal(b.storage.alarm, NOON + 20 * HOUR);
  farms.ana = ripe(4, NOON + 12 * HOUR);
  await b.until(NOON + 20 * HOUR);
  assert.deepEqual(b.sent.map(n => n.body), ['4 trigos esperando por você.']);
});

test('dois horários marcados: cada um sai no seu, e um aviso que falha não derruba o outro', async t => {
  t.mock.method(console, 'error', () => {});
  const farms = { ana: ripe(1, NOON + HOUR), beto: ripe(2, NOON + 2 * HOUR) }, b = board({ farms });
  await b.notices.harvest('beto', NOON + 2 * HOUR); await b.notices.harvest('ana', NOON + HOUR);
  assert.equal(b.storage.alarm, NOON + HOUR);
  await b.until(NOON + HOUR);
  assert.deepEqual(b.sent.map(n => n.to), ['ana']); assert.equal(b.storage.alarm, NOON + 2 * HOUR);
  await b.until(NOON + 2 * HOUR);
  assert.deepEqual(b.sent.map(n => n.to), ['ana', 'beto']);
  const broken = board(); let calls = 0;
  const fails = createNoticeBoard({ storage: broken.storage, now: () => broken.clock.now, playing: () => false, farm: async () => null, send: async () => { calls++; throw new Error('sem rede'); } });
  broken.clock.now = NOON + 11 * HOUR;
  await fails.add(secret('ana')); await fails.add(secret('beto'));
  broken.clock.now = broken.storage.alarm; await fails.alarm();
  assert.equal(calls, 2);
});
