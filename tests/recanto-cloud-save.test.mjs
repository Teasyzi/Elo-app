// Testes da gravação da fazenda do Recanto na conta (src/recanto/cloud-save.js). Não precisam do emulador: npm run test:unit
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloudSaver } from '../src/recanto/cloud-save.js';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const denied = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });
// replies: o que cada gravação responde, em ordem (a última vale para as seguintes).
const setup = (replies, options = {}) => {
  const log = { writes: 0, status: [] };
  const saver = createCloudSaver({
    write: () => replies[Math.min(log.writes++, replies.length - 1)](),
    onStatus: status => log.status.push(status),
    delay: 10, timeout: 60, retry: [30, 60], ...options
  });
  return { saver, log };
};
const ok = async () => {};
const refuse = async () => { throw denied(); };
const silent = () => new Promise(() => {}); // sem internet o Firestore não responde

test('várias mudanças seguidas viram uma gravação só', async () => {
  const { saver, log } = setup([ok]);
  saver.touch(); saver.touch(); saver.touch();
  await wait(40);
  assert.equal(log.writes, 1);
  assert.deepEqual(log.status, ['on']);
});

test('recusa da conta não trava o save: tenta de novo até voltar', async () => {
  const { saver, log } = setup([refuse, refuse, ok]);
  assert.equal(await saver.save(), 'denied');
  await wait(200);
  assert.deepEqual(log.status, ['denied', 'denied', 'on']);
  assert.equal(log.writes, 3);
  saver.touch();
  await wait(40);
  assert.equal(log.writes, 4); // voltou ao normal
});

test('com nova tentativa marcada, jogar não dispara uma gravação a cada mudança', async () => {
  const { saver, log } = setup([refuse], { retry: [500] });
  await saver.save();
  for (let i = 0; i < 5; i++) { saver.touch(); await wait(15); }
  assert.equal(log.writes, 1);
  saver.stop();
});

test('conflito com a conta segura as gravações até alguém decidir', async () => {
  const { saver, log } = setup([async () => { throw Object.assign(new Error('outra fazenda'), { code: 'conflict' }); }]);
  assert.equal(await saver.save(), 'conflict');
  saver.touch(); saver.wake();
  await wait(150);
  assert.equal(log.writes, 1);
  assert.deepEqual(log.status, ['conflict']);
});

test('sem resposta do servidor, devolve "off" em vez de esperar para sempre', async () => {
  const { saver, log } = setup([silent]);
  assert.equal(await saver.save(), 'off');
  assert.deepEqual(log.status, ['off']);
});

test('a resposta que chega atrasada corrige o status', async () => {
  const { saver, log } = setup([() => wait(100)]);
  assert.equal(await saver.save(), 'off');
  await wait(80);
  assert.deepEqual(log.status, ['off', 'on']);
});

test('a internet voltando antecipa a tentativa; sem falha, não faz nada', async () => {
  const { saver, log } = setup([refuse, ok], { retry: [5000] });
  saver.wake();
  assert.equal(log.writes, 0);
  await saver.save();
  saver.wake();
  await wait(20);
  assert.deepEqual(log.status, ['denied', 'on']);
});

test('depois de fechar o jogo, a última gravação sai, mas não avisa nem repete', async () => {
  const { saver, log } = setup([refuse]);
  const last = saver.save();
  saver.stop();
  assert.equal(await last, 'denied');
  await wait(120);
  assert.equal(log.writes, 1);
  assert.deepEqual(log.status, []);
});
