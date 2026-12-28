import test from 'node:test';
import assert from 'node:assert/strict';
import { createUltraTuner, integratedGraphics } from '../src/recanto/ultra-tuner.js';
import { parseQualitySetting, recoverQualitySetting } from '../src/recanto/quality.js';

function frames(tuner, duration, interval) {
    for (let time = 0; time < duration; time += interval) tuner.frame(interval);
    return tuner.step;
}

test('Ultra cai para Alto depois de 15 s de quadros ruins, passando pelos três degraus', () => {
    const tuning = createUltraTuner();
    assert.equal(frames(tuning, 3000, 50), 1);
    assert.equal(frames(tuning, 3000, 50), 2);
    assert.equal(frames(tuning, 3000, 50), 3);
    assert.equal(frames(tuning, 5950, 50), 3);
    assert.equal(tuning.frame(50), 4);
});

test('Ultra sustenta 30 fps no último degrau e reconhece cinco segundos bons', () => {
    const tuning = createUltraTuner();
    frames(tuning, 9000, 50);
    assert.equal(frames(tuning, 8000, 1000 / 30), 3);
    assert.equal(tuning.stable, true);
});

test('Ultra sobe uma vez depois de 30 s com folga e não oscila', () => {
    const tuning = createUltraTuner();
    frames(tuning, 3000, 50);
    frames(tuning, 29500, 16);
    assert.equal(tuning.step, 1);
    assert.equal(frames(tuning, 1000, 16), 0);
    frames(tuning, 3300, 50);
    assert.equal(tuning.step, 1);
    assert.equal(frames(tuning, 35000, 16), 1);
});

test('tempo com o jogo pausado não entra na amostra anterior', () => {
    const tuning = createUltraTuner();
    frames(tuning, 2800, 50);
    tuning.resetTiming();
    assert.equal(frames(tuning, 1000, 50), 0);
});

test('uma tentativa pendente fica no Alto no próximo início', () => {
    const setting = parseQualitySetting({ pref: 'ultra', resolved: 'ultra', trying: 'ultra', clothingMotionHigh: false });
    assert.deepEqual(recoverQualitySetting(setting), { pref: 'high', resolved: 'high', trying: null, ultraOk: false, clothingMotionHigh: false, showFps: false });
    assert.equal(recoverQualitySetting(parseQualitySetting({ pref: 'ultra', resolved: 'ultra' })).pref, 'ultra');
    assert.equal(recoverQualitySetting(parseQualitySetting({ pref: 'auto', resolved: 'high' })).pref, 'auto');
});

test('o contador de quadros só aparece para quem ligou', () => {
    assert.equal(parseQualitySetting(null).showFps, false);
    assert.equal(parseQualitySetting({ pref: 'high' }).showFps, false);
    assert.equal(parseQualitySetting({ pref: 'high', showFps: true }).showFps, true);
});

test('aviso usa o nome da GPU integrada quando o WebGL o entrega', () => {
    assert.equal(integratedGraphics('ANGLE (AMD, AMD Radeon(TM) Graphics, D3D11)'), true);
    assert.equal(integratedGraphics('Intel Iris Xe'), true);
    assert.equal(integratedGraphics('Mali-G76'), true);
    assert.equal(integratedGraphics('AMD Radeon RX 7600'), false);
    assert.equal(integratedGraphics('NVIDIA GeForce RTX 4060'), false);
});
