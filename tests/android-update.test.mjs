import test from 'node:test';
import assert from 'node:assert/strict';
import { androidUpdate, needsAndroidUpdate } from '../shared/app-version.js';

const manifest = {
    available: true, versionCode: 48, minimumVersionCode: 47,
    downloadUrl: 'https://example.com/elo.apk', sha256: 'a'.repeat(64)
};

test('a versão instalada distingue atualização opcional, obrigatória e atual', () => {
    assert.equal(androidUpdate({ installed: 48, manifest }).mode, 'none');
    assert.equal(androidUpdate({ installed: 47, manifest }).mode, 'optional');
    assert.equal(androidUpdate({ installed: 46, manifest }).mode, 'required');
    assert.equal(androidUpdate({ installed: 47, manifest: { ...manifest, minimumVersionCode: 500 } }).required.minimumVersionCode, 48);
});

test('sem manifesto válido, só permanece bloqueada uma exigência já recebida', () => {
    assert.equal(androidUpdate({ installed: 46, manifest: {} }).mode, 'none');
    assert.equal(androidUpdate({ installed: 46, manifest: { ...manifest, downloadUrl: 'javascript:foo' } }).mode, 'none');
    assert.equal(androidUpdate({ installed: 46, cached: manifest }).mode, 'required');
    assert.equal(androidUpdate({ installed: 47, cached: manifest }).required, null);
});

test('um manifesto válido com mínima menor ou distribuição suspensa libera a entrada', () => {
    assert.equal(androidUpdate({ installed: 46, cached: manifest, manifest: { ...manifest, minimumVersionCode: 46 } }).mode, 'optional');
    assert.equal(androidUpdate({ installed: 46, cached: manifest, manifest: { available: false } }).mode, 'none');
});

test('o mínimo configurado no Worker se aplica ao APK, incluindo os que não enviam metadados', () => {
    const android = { minimum: '47', origin: 'https://localhost' };
    assert.equal(needsAndroidUpdate(android), true);
    assert.equal(needsAndroidUpdate({ ...android, app: { p: 'web', v: 47 } }), true);
    assert.equal(needsAndroidUpdate({ ...android, app: { p: 'android', v: 46 } }), true);
    assert.equal(needsAndroidUpdate({ ...android, app: { p: 'android', v: 47 } }), false);
    assert.equal(needsAndroidUpdate({ ...android, minimum: '0' }), false);
    assert.equal(needsAndroidUpdate({ minimum: 47, origin: 'https://teasyzi.github.io' }), false);
    assert.equal(needsAndroidUpdate({ minimum: 47, app: { p: 'android', v: 46 } }), true);
});
