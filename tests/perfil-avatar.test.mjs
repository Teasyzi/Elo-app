import test from 'node:test';
import assert from 'node:assert/strict';
import {
    AVATAR_SCHEMA, AVATAR_SECTIONS, characterToSave, randomAvatarColor, sectionFields
} from '../src/profile/avatar-options.js';

test('cada aba do criador recebe o nome e as opções de todos os seus campos', () => {
    for (const section of AVATAR_SECTIONS) {
        const fields = sectionFields(section);
        assert.deepEqual(fields.map(([key]) => key), section.keys);
        for (const [key, meta] of fields) {
            assert.equal(meta, AVATAR_SCHEMA[key]);
            assert.ok(meta.values.length > 1, `${key} sem opções`);
        }
    }
});

test('nenhuma opção do criador fica sem aba', () => {
    const shown = new Set(AVATAR_SECTIONS.flatMap(section => section.keys));
    const variants = Object.keys(AVATAR_SCHEMA).filter(key => AVATAR_SCHEMA[key].type === 'enum');
    assert.deepEqual(variants.filter(key => !shown.has(key)), []);
});

test('salvar o nome ou a foto não mexe no personagem', () => {
    const config = { provider: 'dicebear', options: { topVariant: 'bob' } };
    assert.equal(characterToSave({ changed: false, ready: true, config }), null);
    assert.equal(characterToSave({ changed: true, ready: true, config }), config);
});

test('com o criador sem carregar, o personagem salvo nunca é trocado por um vazio', () => {
    const empty = { provider: 'dicebear', seed: 'a', options: {} };
    assert.equal(characterToSave({ changed: true, ready: false, config: empty }), null);
    assert.equal(characterToSave({ changed: true, ready: true, config: empty }), null);
});

test('o personagem aleatório usa tons de pele e de cabelo que existem', () => {
    const skin = new Set(), hair = new Set();
    for (let i = 0; i < 100; i++) {
        skin.add(randomAvatarColor('skinColor', () => i / 100));
        hair.add(randomAvatarColor('hairColor', () => i / 100));
    }
    for (const color of [...skin, ...hair]) assert.match(color, /^#[0-9a-f]{6}$/);
    // Azul nunca domina num tom de pele: era o que deixava o personagem azul ou verde.
    for (const color of skin) {
        const [r, g, b] = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16));
        assert.ok(r > g && g > b, `${color} não é tom de pele`);
    }
});
