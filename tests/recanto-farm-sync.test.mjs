// Testes de qual fazenda do Recanto vale ao abrir o jogo (src/recanto/farm-sync.js). Não precisam do emulador: npm run test:unit
import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseFarm, cleanSync, knowsFarm, markSaved, markSent, newSync } from '../src/recanto/farm-sync.js';

const farm = updatedAt => ({ updatedAt });

test('aparelho novo sem conseguir ler a conta não começa uma fazenda nova', () => {
  assert.equal(chooseFarm({ local: null, remote: null, read: false, sync: null }), 'unread');
  assert.equal(chooseFarm({ local: { look: {} }, remote: null, read: false, sync: null }), 'unread'); // protótipo antigo: só o personagem
});

test('fazenda nova só quando a conta foi lida e está vazia', () => {
  assert.equal(chooseFarm({ local: null, remote: null, read: true, sync: null }), 'new');
  assert.equal(chooseFarm({ local: null, remote: farm(10), read: true, sync: null }), 'remote');
});

test('sem internet, joga com a cópia do aparelho', () => {
  assert.equal(chooseFarm({ local: farm(10), remote: null, read: false, sync: newSync(farm(10)) }), 'local');
});

test('um aparelho só: vale a mais nova, sem perguntar', () => {
  const sync = newSync(farm(10));
  assert.equal(chooseFarm({ local: farm(20), remote: farm(10), read: true, sync }), 'local');
  assert.equal(chooseFarm({ local: farm(10), remote: farm(10), read: true, sync }), 'remote');
  assert.equal(chooseFarm({ local: farm(20), remote: farm(10), read: true, sync: null }), 'local'); // aparelho de antes deste controle
});

test('o jogo fechou antes da confirmação: reconhece a própria gravação', () => {
  const sync = markSent(markSent(newSync(farm(10)), farm(20)), farm(30));
  assert.equal(chooseFarm({ local: farm(40), remote: farm(20), read: true, sync }), 'local');
});

test('jogou em outro aparelho e neste sem internet: pergunta', () => {
  const sync = newSync(farm(10));
  assert.equal(chooseFarm({ local: farm(40), remote: farm(30), read: true, sync }), 'ask');
  assert.equal(knowsFarm(sync, farm(30)), false);
});

test('outro aparelho jogou por último: abre a da conta', () => {
  assert.equal(chooseFarm({ local: farm(20), remote: farm(50), read: true, sync: newSync(farm(20)) }), 'remote');
});

test('confirmar uma gravação limpa as enviadas antes dela', () => {
  let sync = markSent(markSent(newSync(farm(10)), farm(20)), farm(30));
  sync = markSaved(sync, farm(20));
  assert.deepEqual(sync, { base: 20, sent: [30] });
  assert.deepEqual(markSaved(sync, farm(15)), { base: 20, sent: [30] }); // confirmação fora de ordem não volta atrás
});

test('controle guardado no aparelho com defeito é ignorado', () => {
  for (const raw of [null, 'x', {}, { base: 'ontem' }]) assert.equal(cleanSync(raw), null);
  assert.deepEqual(cleanSync({ base: 5, sent: [6, 'x', 7] }), { base: 5, sent: [6, 7] });
});
