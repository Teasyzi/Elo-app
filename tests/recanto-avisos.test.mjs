// Avisos do Recanto no aparelho: as chaves, para onde o aviso leva e o pedido de "Colheita pronta" ao sair do jogo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RECANTO_NOTICES, linkNotice, noticeKind, noticeLink, noticeOn } from '../shared/recanto-avisos.js';
import { settingsRows } from '../src/notifications/rows.js';
import { createHarvestMark } from '../src/recanto/avisos.js';
import { createNoticeOpener } from '../src/recanto/abrir.js';

const row = (prefs, key) => settingsRows(prefs).find(r => r.key === key);

test('as duas chaves aparecem nas notificações do Elo, ao lado da antiga do Recanto', () => {
    const keys = settingsRows({}).map(r => r.key);
    assert.deepEqual(keys.slice(keys.indexOf('recanto'), keys.indexOf('recanto') + 3), ['recanto', 'recanto_segredo', 'recanto_colheita']);
    assert.ok(settingsRows({}).every(r => r.title && r.text));
});

test('quem tinha desligado o Recanto não passa a receber os avisos novos', () => {
    assert.equal(row({ recanto: false }, 'recanto_segredo').on, false);
    assert.equal(row({ recanto: false, recanto_colheita: true }, 'recanto_colheita').on, true);
    assert.equal(row({}, 'recanto_segredo').on, true);
    assert.equal(row({ recanto: true, recanto_segredo: false }, 'recanto_segredo').on, false);
});

test('as outras chaves seguem como antes: ligadas, menos a de ocultar o conteúdo', () => {
    assert.equal(row({}, 'messages').on, true);
    assert.equal(row({ messages: false }, 'messages').on, false);
    assert.equal(row({}, 'hideContent').on, false);
});

test('tocar no aviso abre o Recanto; o de visita continua abrindo o Elo', () => {
    assert.equal(noticeKind('recanto_segredo'), 'segredo');
    assert.equal(noticeKind('RECANTO_COLHEITA'), 'colheita');
    for (const type of ['recanto_visit', 'recanto', 'chat', '', undefined]) assert.equal(noticeKind(type), '');
    for (const { kind } of RECANTO_NOTICES) {
        const link = noticeLink(`recanto_${kind}`);
        assert.equal(linkNotice(new URL(link, 'https://elo.test/app/').search), kind);
    }
    assert.equal(noticeLink('chat'), './index.html');
    assert.equal(linkNotice('?abrir=outra'), '');
    assert.equal(linkNotice('?join=1234'), '');
});

test('o jogo só abre pelo aviso quando o Elo terminou de carregar, e uma vez só', async () => {
    const opened = [];
    let loaded = false;
    const go = createNoticeOpener({ ready: () => loaded, busy: () => false, open: what => opened.push(what), every: 5, limit: 500 });
    go('segredo'); go('segredo');
    await new Promise(r => setTimeout(r, 25));
    assert.deepEqual(opened, []);
    loaded = true;
    await new Promise(r => setTimeout(r, 25));
    assert.deepEqual(opened, [{ toDoor: true }], 'o aviso do segredo leva para a porta da árvore');
    go('colheita');
    await new Promise(r => setTimeout(r, 25));
    assert.deepEqual(opened[1], { toDoor: false });
});

test('com o jogo aberto, ou sem o Elo carregar, o aviso não abre outro jogo', async () => {
    const opened = [];
    createNoticeOpener({ ready: () => true, busy: () => true, open: what => opened.push(what), every: 5, limit: 50 })('colheita');
    let checks = 0;
    createNoticeOpener({ ready: () => { checks++; return false; }, busy: () => false, open: what => opened.push(what), every: 5, limit: 30 })('colheita');
    await new Promise(r => setTimeout(r, 90));
    const stopped = checks;
    await new Promise(r => setTimeout(r, 40));
    assert.deepEqual(opened, []);
    assert.equal(checks, stopped, 'para de tentar');
});

const NOW = 1_800_000_000_000;
const field = (w = NOW) => ({ tiles: { '1,1': { c: 'wheat', w } } });
const markFor = (farm, { wanted = true } = {}) => {
    const calls = [], kept = new Map();
    const storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k) };
    const mark = createHarvestMark({ uid: 'ana', farm: () => farm, now: () => NOW, wanted: () => wanted, storage, call: async on => { calls.push(on); } });
    return { mark, calls };
};

test('ao sair com a plantação crescendo, o aviso é marcado depois de a fazenda salvar; ao voltar, desmarcado', async () => {
    const { mark, calls } = markFor(field());
    let saved;
    const leaving = mark.leave(new Promise(r => { saved = r; }));
    await null;
    assert.deepEqual(calls, []);
    saved('on');
    await leaving;
    assert.deepEqual(calls, [true]);
    await mark.back();
    assert.deepEqual(calls, [true, false]);
    await mark.back();
    assert.equal(calls.length, 2, 'sem nada marcado, não chama de novo');
});

test('sem nada para esperar, não há aviso: campo vazio, planta sem água, colheita já pronta ou chave desligada', async () => {
    for (const [farm, opts] of [[{ tiles: {} }], [field(0)], [field(1)], [field(), { wanted: false }]]) {
        const { mark, calls } = markFor(farm, opts);
        await mark.leave(Promise.resolve('on'));
        assert.deepEqual(calls, []);
    }
});

test('quem sai e volta logo não deixa um aviso marcado para trás', async () => {
    let saved;
    const { mark, calls } = markFor(field());
    const leaving = mark.leave(new Promise(r => { saved = r; }));
    await mark.back();
    saved('on');
    await leaving;
    assert.ok(!calls.includes(true));
});

test('sem internet, o aviso não derruba o jogo', async () => {
    const mark = createHarvestMark({ uid: 'ana', farm: () => field(), now: () => NOW, wanted: () => true, storage: null, call: async () => { throw new Error('sem conexão'); } });
    await mark.leave(Promise.resolve('on'));
    await mark.back();
});

test('o Worker lê a mesma chave: cada tipo desliga sozinho', () => {
    assert.equal(noticeOn(undefined, 'segredo'), true);
    assert.equal(noticeOn({ recanto_colheita: false }, 'colheita'), false);
    assert.equal(noticeOn({ recanto_colheita: false }, 'segredo'), true);
    assert.equal(noticeOn({ recanto: false, recanto_segredo: true }, 'segredo'), true, 'ligou de novo só este');
});

test('se a fazenda não salvou na conta, não marca: o servidor avisaria pela fazenda antiga', async () => {
    for (const status of ['conflict', 'off', 'denied', undefined]) {
        const { mark, calls } = markFor(field());
        await mark.leave(Promise.resolve(status));
        assert.deepEqual(calls, []);
    }
});
