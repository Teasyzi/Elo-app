import test from 'node:test';
import assert from 'node:assert/strict';
import avataaars from '@dicebear/styles/avataaars.json' with { type: 'json' };
import {
    AVATAR_COLORS, AVATAR_PARTS, DEFAULT_LOOK, drawOptions, isChosen, lookToCharacter, partChoices, randomLook, stageColor
} from '../src/profile/avatar-options.js';
import { avatarUri, drawAvatarSVG, lookFromCharacter, lookUri } from '../src/profile/avatar-draw.js';
import { lookFromAvatar } from '../src/recanto/appearance.js';

// Ids internos mudam conforme as opções; não fazem parte do desenho.
const shape = svg => svg.replace(/-[0-9a-f]{8}(?=["')])/g, '');
const drawn = look => { const { options, seed } = lookToCharacter(look); return shape(drawAvatarSVG(options, seed)); };

test('o criador mostra todas as peças que o estilo tem, e nenhuma que não existe', () => {
    for (const part of AVATAR_PARTS.filter(part => part.id.endsWith('Variant'))) {
        const available = Object.keys(avataaars.components[part.id.replace('Variant', '')].variants).filter(id => id !== 'graphicShirt').sort();
        assert.deepEqual(Object.keys(part.items).filter(Boolean).sort(), available, part.title);
    }
    const prints = AVATAR_PARTS.find(part => part.prints).prints;
    assert.deepEqual(Object.keys(prints).sort(), Object.keys(avataaars.components.clothesGraphic.variants).sort());
});

test('cada opção muda o desenho e só ela fica marcada', () => {
    for (const part of AVATAR_PARTS) {
        const choices = partChoices(part), seen = new Set(), names = new Set();
        for (const { set, name } of choices) {
            const look = { ...DEFAULT_LOOK, ...set };
            seen.add(drawn(look));
            names.add(name);
            assert.equal(choices.filter(other => isChosen(look, other.set)).length, 1, `${part.title}: ${name}`);
        }
        assert.equal(seen.size, choices.length, `${part.title} tem opções que saem iguais`);
        assert.equal(names.size, choices.length, `${part.title} tem nomes repetidos`);
    }
});

test('a cor oferecida para a peça muda o desenho, inclusive a do chapéu', () => {
    for (const part of AVATAR_PARTS.filter(part => part.color)) for (const { set, name } of partChoices(part)) {
        const look = { ...DEFAULT_LOOK, ...set }, key = part.color(look);
        if (!key) continue;
        const [a, b] = AVATAR_COLORS[key].slice(-2);
        assert.notEqual(drawn({ ...look, [key]: a }), drawn({ ...look, [key]: b }), `${name} não usa ${key}`);
    }
});

test('salvar e abrir de novo traz o mesmo personagem', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 200; i++) {
        const look = randomLook(random), character = lookToCharacter(look), again = lookFromCharacter(character, 'uid');
        assert.equal(drawn(again), drawn(look));
        // O formato que as versões antigas do app e o Worker entendem.
        assert.equal(character.provider, 'dicebear');
        assert.equal(character.style, 'avataaars');
        for (const [key, value] of Object.entries(character.options)) {
            assert.equal(typeof value, 'string', key);
            if (key.endsWith('Color')) assert.match(value, /^[0-9a-f]{6}$/);
        }
    }
});

test('o personagem salvo não leva o id da conta', () => {
    assert.ok(!JSON.stringify(lookToCharacter(lookFromCharacter({ provider: 'dicebear', seed: 'uid-secreto', options: {} }, 'uid-secreto'))).includes('uid-secreto'));
});

test('quem salvou poucas opções abre o criador com o mesmo personagem da tela', () => {
    for (const [seed, options] of [['abc', {}], ['uid-1', { topVariant: 'bob', hairColor: '724133' }], ['x', { accessoriesProbability: '10', facialHairProbability: '10' }], ['random-1', { clothesVariant: 'graphicShirt', clothesGraphicVariant: 'none' }]]) {
        const look = lookFromCharacter({ provider: 'dicebear', style: 'avataaars', seed, options });
        assert.equal(drawn(look), shape(drawAvatarSVG(options, seed)), seed);
    }
    assert.equal(lookFromCharacter({ skin: 'fcd34d', hair: 'spiky' }), null, 'o SVG antigo não abre como DiceBear');
    assert.equal(lookFromCharacter(null), null);
});

test('opção estragada na conta não derruba a tela', () => {
    assert.deepEqual(drawOptions({ topVariant: 'bob,bun', hairColor: '#ABCDEF', skinColor: 'azul', accessoriesVariant: 'none', facialHairProbability: '0', coins: 5, eyesVariant: '"><x' }),
        { topVariant: ['bob', 'bun'], hairColor: ['#abcdef'], facialHairProbability: 0 });
    for (const options of [null, undefined, { skinColor: 'zzz' }, { topVariant: 'nao-existe' }, { topVariant: 'inventado' }, { facialHairProbability: 'muita' }, { hairColor: ['1c1917', 'ec4899'] }]) {
        assert.match(drawAvatarSVG(options, 'a'), /^<svg/);
    }
    assert.ok(avatarUri({ topVariant: 'bob' }, 'a').startsWith('data:image/svg+xml'));
    assert.ok(!/["'<>\s]/.test(avatarUri({}, '"><img src=x>').replace(/'/g, '')), 'o endereço cabe num atributo src');
    assert.ok(lookUri(DEFAULT_LOOK, '30 20 220 220').includes(encodeURIComponent('viewBox="30 20 220 220"')));
});

test('personagem antigo com texto no lugar da cor não vira código na tela dos outros', async () => {
    globalThis.window ||= {};
    globalThis.currentUser ??= null;
    await import('../src/profile/avatar.js');
    const evil = '"/><img src=x onerror=alert(1)>';
    const html = window.renderAvatar({ skin: evil, hairColor: evil, shirtColor: evil, pantsColor: evil, hair: evil, face: evil });
    assert.ok(!html.includes('<img') && !html.includes('undefined'), html.slice(0, 200));
    assert.ok(window.renderAvatar({ skin: 'abcdef', shirtColor: '#123456' }).includes('fill="#abcdef"'));
    const dice = window.renderAvatar({ provider: 'dicebear', seed: evil, options: { topVariant: evil, hairColor: evil } }, evil);
    assert.equal(dice.match(/</g).length, 1, dice.slice(0, 200));
});

test('a cor do palco deixa ver cabelo preto e texto branco', () => {
    for (const color of AVATAR_COLORS.clothesColor) {
        const light = Number(stageColor(color).match(/ (\d+)%\)$/)[1]);
        assert.ok(light >= 36 && light <= 46, `${color}: ${stageColor(color)}`);
    }
});

test('careca no app começa careca no Recanto', () => {
    assert.equal(lookFromAvatar(lookToCharacter({ ...DEFAULT_LOOK, topVariant: '' })).hair, 'bald');
    assert.equal(lookFromAvatar(lookToCharacter({ ...DEFAULT_LOOK, topVariant: 'bun' })).hair, 'bun');
});
