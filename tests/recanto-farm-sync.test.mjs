// Testes de qual fazenda do Recanto vale ao abrir o jogo (src/recanto/farm-sync.js). Não precisam do emulador: npm run test:unit
import test from 'node:test';
import assert from 'node:assert/strict';
import { FARM_RECHECK_MS, chooseFarm, cleanSync, createFarmWriter, knowsFarm, markSaved, markSent, newSync, nextVersion } from '../src/recanto/farm-sync.js';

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

// ---------- Gravar com o jogo aberto em dois aparelhos ----------
// A conta de mentira e os aparelhos ligados nela.
const world = () => {
  const account = { farm: null, reads: 0, writes: 0, time: 0 };
  const device = ({ farm: start, opened = 'remote', read = true }) => {
    const box = { farm: structuredClone(start), sync: opened === 'remote' ? newSync(start) : null };
    box.writer = createFarmWriter({
      farm: () => box.farm, loadSync: () => box.sync, storeSync: s => { box.sync = s; }, read, saved: opened === 'remote', now: () => account.time,
      send: async farm => { account.writes++; account.farm = farm; },
      sendChecked: async (farm, check) => { account.reads++; check(account.farm); account.writes++; account.farm = farm; },
      readAccount: async () => { account.reads++; return account.farm; }
    });
    box.play = (coins, at) => { box.farm = { ...box.farm, coins, updatedAt: at }; };
    return box;
  };
  return { account, device };
};
const start = { coins: 1, updatedAt: 10 };

test('jogando num aparelho só, grava sem reler a conta', async () => {
  const { account, device } = world();
  account.farm = start;
  const phone = device({ farm: start });
  for (let i = 1; i <= 5; i++) { account.time += 5000; phone.play(i + 1, 10 + i); await phone.writer.write(); }
  assert.deepEqual([account.farm.coins, account.writes, account.reads], [6, 5, 0]);
});

test('sem mudança, não grava: fechar ou esconder o jogo parado não passa por cima de nada', async () => {
  const { account, device } = world();
  account.farm = start;
  const pc = device({ farm: start });
  account.farm = { coins: 99, updatedAt: 50 }; // jogou no celular
  account.time += 5000;
  await pc.writer.write();
  assert.deepEqual([account.farm.coins, account.writes, account.reads], [99, 0, 0]);
});

test('o jogo ficou aberto e a conta mudou em outro aparelho: não grava por cima', async () => {
  const { account, device } = world();
  account.farm = start;
  const pc = device({ farm: start }), phone = device({ farm: start });
  account.time += 5000; phone.play(99, 50); await phone.writer.write();
  account.time += FARM_RECHECK_MS + 1; pc.play(2, 60);
  await assert.rejects(pc.writer.write(), { code: 'conflict' });
  assert.equal(account.farm.coins, 99);
});

test('depois de um tempo parado no mesmo aparelho, relê a conta uma vez e segue gravando', async () => {
  const { account, device } = world();
  account.farm = start;
  const phone = device({ farm: start });
  account.time += FARM_RECHECK_MS + 1; phone.play(2, 60); await phone.writer.write();
  account.time += 5000; phone.play(3, 70); await phone.writer.write();
  assert.deepEqual([account.farm.coins, account.writes, account.reads], [3, 2, 1]);
});

test('abriu sem ler a conta: confere antes da primeira gravação', async () => {
  const { account, device } = world();
  account.farm = { coins: 99, updatedAt: 50 };
  const phone = device({ farm: { coins: 2, updatedAt: 60 }, opened: 'local', read: false });
  await assert.rejects(phone.writer.write(), { code: 'conflict' });
  assert.equal(account.farm.coins, 99);
});

test('duas abas do mesmo navegador: o controle guardado é um só, mas cada uma sabe o que ela viu', async () => {
  const { account, device } = world();
  account.farm = start;
  const a = device({ farm: start }), b = device({ farm: start });
  account.time += 5000; b.play(99, 50); await b.writer.write();
  a.sync = b.sync; // o mesmo localStorage
  account.time += FARM_RECHECK_MS + 1; a.play(2, 60);
  await assert.rejects(a.writer.write(), { code: 'conflict' });
});

test('ao voltar para o jogo, diz se a conta mudou em outro aparelho', async () => {
  const { account, device } = world();
  account.farm = start;
  const pc = device({ farm: start });
  assert.equal(await pc.writer.look(), 'same'); // acabou de abrir: nem relê
  assert.equal(account.reads, 0);
  account.time += FARM_RECHECK_MS + 1;
  assert.equal(await pc.writer.look(), 'same');
  account.farm = { coins: 99, updatedAt: 50 };
  account.time += FARM_RECHECK_MS + 1;
  assert.equal(await pc.writer.look(), 'newer');   // parado aqui: é só abrir a da conta
  pc.play(2, 60);
  account.time += FARM_RECHECK_MS + 1;
  assert.equal(await pc.writer.look(), 'conflict'); // mudou nos dois: a pessoa escolhe
});

test('o câmbio mexe na fazenda da conta: a versão que o servidor gravou passa a ser conhecida', async () => {
  const { account, device } = world();
  account.farm = start;
  const phone = device({ farm: start });
  account.farm = { coins: 0, updatedAt: 40 };
  phone.writer.know(40);
  account.time += FARM_RECHECK_MS + 1; phone.play(0, 60);
  await phone.writer.write();
  assert.equal(account.farm.updatedAt, 60);
});

test('relógio atrasado em um dos aparelhos não faz a versão andar para trás', () => {
  assert.equal(nextVersion({ updatedAt: 10 }, 50), 50);
  assert.equal(nextVersion({ updatedAt: 1000 }, 700), 1001);
  assert.equal(nextVersion({}, 700), 700);
});
