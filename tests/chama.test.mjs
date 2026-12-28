import test from 'node:test';
import assert from 'node:assert/strict';
import { streakStateFor } from '../src/streak/streak-state.js';

const HOJE = '2026-12-28';
const elo = today => ({ users: { ana: {}, bia: {} }, streak: { current: 4, today } });

test('a Chama devolve quem já fez check-in hoje, e não a data', () => {
    const state = streakStateFor(elo({ ana: HOJE, bia: '2026-12-27' }), HOJE);
    assert.deepEqual(state.today, { ana: HOJE });
    assert.deepEqual(state.checkedUsers, ['ana']);
    assert.equal(state.status, 'at_risk');
    assert.equal(state.current, 4);
});

test('com o check-in dos dois a Chama do dia está completa', () => {
    const state = streakStateFor(elo({ ana: HOJE, bia: HOJE }), HOJE);
    assert.equal(state.bothChecked, true);
    assert.equal(state.status, 'completed');
});

test('sozinho ou sem dados a Chama não quebra', () => {
    assert.equal(streakStateFor({ users: { ana: {} } }, HOJE).status, 'waiting_partner');
    assert.deepEqual(streakStateFor({ users: { ana: {}, bia: {} }, streak: null }, HOJE).today, {});
    assert.equal(streakStateFor(null, HOJE).bothChecked, false);
});
