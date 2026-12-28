// Auditoria de 28/12/2026: o que vem do banco não vira código na página, e o que foi apagado some.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanReactions, deletedFrom, docsWithId, isPlainToken } from '../src/core/live-list.js';

const listeners = {};
globalThis.Element = class { constructor(attrs = {}) { this.attrs = attrs; this.parentElement = null; } closest(sel) { return sel.slice(1, -1) in this.attrs ? this : null; } getAttribute(n) { return this.attrs[n]; } hasAttribute(n) { return n in this.attrs; } };
globalThis.document = { addEventListener: (type, fn) => { listeners[type] = fn; }, getElementById: () => null };
globalThis.window = globalThis;
const { installActionDelegation } = await import('../src/ui/actions.js');
installActionDelegation();
const click = action => { console.warn = () => {}; listeners.click({ target: new Element({ 'data-click': action }), cancelBubble: false }); };

const doc = (id, data) => ({ id, data: () => data });
const snapshot = (docs, removed = []) => ({ docs, docChanges: () => removed.map(d => ({ type: 'removed', doc: d })) });

test('o id é sempre o do documento, nunca um campo que outra pessoa escreveu', () => {
    const list = docsWithId([doc('m1', { id: `x"><img onerror=1>`, text: 'oi' }), doc('1712345678901.234_ab-c', { text: 'antiga' })]);
    assert.deepEqual(list, [{ id: 'm1', text: 'oi' }, { id: '1712345678901.234_ab-c', text: 'antiga' }]);
});

test('documento com id que quebraria o HTML ou a ação do botão não entra na lista', () => {
    for (const id of [`x');eval('1`, 'x"y', 'a<b', 'a b', 'a&b', 'a`b', 'a\\b', '']) assert.equal(isPlainToken(id), false, id);
    assert.deepEqual(docsWithId([doc(`x');leaveElo('`, {}), doc('ok', {})]).map(d => d.id), ['ok']);
});

test('reação só vale se for um emoji, inclusive os compridos', () => {
    assert.deepEqual(cleanReactions({ a: '❤️', b: '👩🏽‍❤️‍💋‍👨🏽', c: '<img src=x onerror=1>', d: null, e: 7, f: `');eval('1` }), { a: '❤️', b: '👩🏽‍❤️‍💋‍👨🏽' });
    assert.deepEqual(cleanReactions(null), {});
});

test('mensagem apagada sai da conversa; a que só passou do limite da janela fica', () => {
    const m = (id, timestamp) => doc(id, { timestamp });
    // Janela de 3 cheia: chegou a 5 e a 2 saiu por ser a mais velha.
    assert.deepEqual([...deletedFrom(snapshot([m('5', 5), m('4', 4), m('3', 3)], [m('2', 2)]), 3)], []);
    // Apagaram a 4: a 2 entrou no lugar.
    assert.deepEqual([...deletedFrom(snapshot([m('5', 5), m('3', 3), m('2', 2)], [m('4', 4)]), 3)], ['4']);
    // Conversa curta: tudo o que sai foi apagado, até a mais velha.
    assert.deepEqual([...deletedFrom(snapshot([m('5', 5)], [m('1', 1)]), 3)], ['1']);
    assert.deepEqual([...deletedFrom(snapshot([], [m('1', 1)]), 3)], ['1']);
});

test('data-click só chama funções do app: nada do navegador', () => {
    const calls = [];
    globalThis.abrirFoto = (...a) => calls.push(a);
    click(`event.stopPropagation;`); // sintaxe inválida: recusa sem quebrar
    click(`abrirFoto('m1', 80, true)`);
    assert.deepEqual(calls, [['m1', 80, true]]);
    globalThis.__furo = 0;
    click(`abrirFoto('x');eval('globalThis.__furo=1')`);
    click(`Function('globalThis.__furo=1')`);
    click(`setTimeout('globalThis.__furo=1', 0)`);
    click(`document.addEventListener('click', abrirFoto)`);
    click(`eloAfterModal('eval', 0, 'globalThis.__furo=1')`);
    assert.equal(calls.length, 2, 'a função do app roda; a do navegador, não');
    assert.equal(typeof listeners.click, 'function');
    return new Promise(done => setTimeout(() => { assert.equal(globalThis.__furo, 0); done(); }, 30));
});

test('setTimeout com uma função do app continua valendo', async () => {
    let abriu = 0;
    globalThis.abrirTela = () => { abriu++; };
    click(`setTimeout(abrirTela, 5)`);
    click(`eloAfterModal('abrirTela', 5)`);
    await new Promise(done => setTimeout(done, 40));
    assert.equal(abriu, 2);
});
