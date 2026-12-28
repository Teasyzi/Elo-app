import test from 'node:test';
import assert from 'node:assert/strict';
import { Avatar, Style } from '@dicebear/core';
import avataaars from '@dicebear/styles/avataaars.json' with { type: 'json' };
import {
    AVATAR_COLORS, AVATAR_PARTS, DEFAULT_LOOK, drawOptions, ELO_PIECES, eloPieces, isChosen, lookToCharacter, partChoices, randomLook, stageColor
} from '../src/profile/avatar-options.js';
import { avatarUri, drawAvatarSVG, lookFromCharacter, lookUri } from '../src/profile/avatar-draw.js';
import { withEloPieces } from '../src/profile/avatar-pieces.js';
import { cleanLook } from '../src/recanto/look.js';
import { lookFromAvatar } from '../src/recanto/appearance.js';

// Ids internos mudam conforme as opções; não fazem parte do desenho.
const shape = svg => svg.replace(/-[0-9a-f]{8}(?=["')])/g, '');
const drawn = look => { const { options, seed } = lookToCharacter(look); return shape(drawAvatarSVG(options, seed)); };
const inCreator = look => shape(decodeURIComponent(lookUri(look).replace(/^[^,]*,/, '')));
const dice = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const variantsOf = (style, key) => Object.keys(style.components[key.replace('Variant', '')]?.variants || {});
const NEW_PIECES = Object.entries(ELO_PIECES).flatMap(([key, pieces]) => Object.keys(pieces).map(id => [key, id]));
const wearing = (key, id) => ({ ...DEFAULT_LOOK, ...(key === 'clothesGraphicVariant' && { clothesVariant: 'graphicShirt' }), [key]: id });

test('o criador mostra todas as peças que o estilo tem, e nenhuma que não existe', () => {
    const style = withEloPieces(avataaars);
    for (const part of AVATAR_PARTS.filter(part => part.id.endsWith('Variant'))) {
        const available = variantsOf(style, part.id).filter(id => id !== 'graphicShirt').sort();
        assert.deepEqual(Object.keys(part.items).filter(Boolean).sort(), available, part.title);
    }
    const prints = AVATAR_PARTS.find(part => part.prints).prints;
    assert.deepEqual(Object.keys(prints).sort(), variantsOf(style, 'clothesGraphicVariant').sort());
});

test('cada peça do Elo tem uma substituta que o Avataaars conhece', () => {
    const style = withEloPieces(avataaars);
    assert.equal(NEW_PIECES.length, 38);
    for (const [key, pieces] of Object.entries(ELO_PIECES)) {
        const known = variantsOf(avataaars, key);
        assert.deepEqual(variantsOf(style, key).filter(id => !known.includes(id)).sort(), Object.keys(pieces).sort(), key);
        for (const [id, standIn] of Object.entries(pieces)) assert.ok(standIn === '' || known.includes(standIn), `${id} → ${standIn}`);
    }
});

test('o personagem com peça do Elo vai para a conta num formato que a versão antiga desenha', () => {
    for (const [key, id] of NEW_PIECES) {
        const { options } = lookToCharacter(wearing(key, id));
        for (const [name, value] of Object.entries(options)) {
            if (name.startsWith('elo') || !name.endsWith('Variant')) continue;
            assert.ok(variantsOf(avataaars, name).includes(value), `${id}: ${name}=${value}`);
        }
        assert.ok(Object.values(options).includes(id), id);
    }
    // O Worker aceita até 30 opções, com textos de até 60 letras.
    const full = lookToCharacter({
        ...DEFAULT_LOOK, topVariant: 'capBack', hairColor: '#1c1917,#ec4899', facialHairVariant: 'goatee', accessoriesVariant: 'hearts', earringVariant: 'hoop',
        detailVariant: 'frecklesBlush', extraVariant: 'headphones', clothesVariant: 'graphicShirt', clothesGraphicVariant: 'halfLeft'
    }).options;
    assert.ok(Object.keys(full).length <= 30, `${Object.keys(full).length} opções`);
});

test('se a versão antiga do app trocou a peça, vale a troca', () => {
    const saved = lookToCharacter({ ...DEFAULT_LOOK, topVariant: 'ponytail', facialHairVariant: 'sideburns', clothesVariant: 'graphicShirt', clothesGraphicVariant: 'cat' }).options;
    assert.deepEqual(eloPieces(saved), { topVariant: 'ponytail', facialHairVariant: 'sideburns', clothesVariant: 'graphicShirt', clothesGraphicVariant: 'cat' });
    assert.deepEqual(eloPieces({ ...saved, topVariant: 'bob', facialHairProbability: '100', facialHairVariant: 'beardLight', clothesVariant: 'hoodie' }), {});
    assert.deepEqual(eloPieces({ ...saved, topProbability: '0' }).topVariant, undefined);
    for (const options of [null, undefined, {}, { eloTop: 'constructor' }, { eloTop: ['ponytail'], topVariant: 'bun' }, { eloEarring: '"><x' }, { eloExtra: 7 }]) assert.deepEqual(eloPieces(options), {});
    assert.equal(eloPieces({ eloExtra: 'bow', eloExtraColor: '"><x' }).extraColor, DEFAULT_LOOK.extraColor);
});

test('avatar sem peça do Elo sai igual ao de antes, com o estilo original', () => {
    const plain = new Style(avataaars), before = (options, seed) => shape(new Avatar(plain, { ...drawOptions(options), seed }).toString());
    for (let i = 0; i < 40; i++) assert.equal(shape(drawAvatarSVG(i % 2 ? {} : { hairColor: '724133' }, `uid-${i}`)), before(i % 2 ? {} : { hairColor: '724133' }, `uid-${i}`));
});

test('o que aparece no criador é o que aparece no app depois de salvar', () => {
    const random = dice(11);
    for (let i = 0; i < 150; i++) { const look = randomLook(random); assert.equal(inCreator(look), drawn(look)); }
    for (const [key, id] of NEW_PIECES) assert.equal(inCreator(wearing(key, id)), drawn(wearing(key, id)), id);
});

test('cabelo de duas cores: a raiz e as pontas ficam guardadas', () => {
    const duo = AVATAR_COLORS.hairColor.find(color => color.includes(','));
    for (const topVariant of ['bob', 'ponytail', 'cap', '']) {
        const look = { ...DEFAULT_LOOK, topVariant, hairColor: duo }, { options } = lookToCharacter(look);
        assert.deepEqual([options.hairColor, options.eloHair], [duo.slice(1, 7), duo.replace(/#/g, '')]);
        assert.equal(lookFromCharacter({ provider: 'dicebear', options, seed: 'elo' }).hairColor, duo, topVariant);
    }
    assert.match(drawn({ ...DEFAULT_LOOK, hairColor: duo }), /<linearGradient/);
    // Trocou a cor numa versão antiga, ou o texto veio estragado: vale a cor simples.
    const { options } = lookToCharacter({ ...DEFAULT_LOOK, hairColor: duo });
    for (const other of [{ hairColor: 'ffffff' }, { eloHair: 'zzz,"><x' }, { eloHair: ['1c1917', 'ec4899'] }]) assert.deepEqual(eloPieces({ ...options, ...other }), {});
    // Uma lista de cores sem o degradê é o sorteio de versões antigas: continua uma cor só.
    assert.match(lookFromCharacter({ provider: 'dicebear', options: { hairColor: '1c1917,ec4899' }, seed: 'a' }).hairColor, /^#[0-9a-f]{6}$/);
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
    const random = dice();
    for (let i = 0; i < 200; i++) {
        const look = randomLook(random), character = lookToCharacter(look), again = lookFromCharacter(character, 'uid');
        assert.equal(drawn(again), drawn(look));
        for (const key of ['hairColor', 'facialHairColor', 'hatColor', 'accessoriesColor', 'clothesColor']) assert.equal(again[key], look[key], key);
        // O formato que as versões antigas do app e o Worker entendem.
        assert.equal(character.provider, 'dicebear');
        assert.equal(character.style, 'avataaars');
        for (const [key, value] of Object.entries(character.options)) {
            assert.equal(typeof value, 'string', key);
            // A API confere toda chave que termina em "Color": outra coisa ali, e a versão antiga fica sem desenho.
            if (key.endsWith('Color')) assert.match(value, /^[0-9a-f]{6}$/, key);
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
    const image = window.renderAvatar({ provider: 'dicebear', seed: evil, options: { topVariant: evil, hairColor: evil, eloTop: evil, eloExtra: 'bow', eloExtraColor: evil } }, evil);
    assert.equal(image.match(/</g).length, 1, image.slice(0, 200));
});

test('a cor do palco deixa ver cabelo preto e texto branco', () => {
    for (const color of AVATAR_COLORS.clothesColor) {
        const light = Number(stageColor(color).match(/ (\d+)%\)$/)[1]);
        assert.ok(light >= 36 && light <= 46, `${color}: ${stageColor(color)}`);
    }
});

test('peça do Elo no app vira a peça parecida no Recanto', () => {
    const recanto = look => cleanLook(lookFromAvatar(lookToCharacter({ ...DEFAULT_LOOK, ...look })));
    const cases = [
        [{ topVariant: 'ponytail' }, { hair: 'ponytail' }], [{ topVariant: 'braids' }, { hair: 'braids' }], [{ topVariant: 'mohawk' }, { hair: 'mohawk' }],
        [{ topVariant: 'cap' }, { hair: 'hat' }], [{ facialHairVariant: 'goatee' }, { facialHair: 'goatee' }], [{ facialHairVariant: 'sideburns' }, { facialHair: 'none' }],
        [{ accessoriesVariant: 'hearts' }, { glasses: 'heart' }], [{ accessoriesVariant: 'catEye' }, { glasses: 'cat' }],
        [{ detailVariant: 'frecklesBlush' }, { freckles: 'many', blush: 'strong' }], [{ detailVariant: 'mole' }, { mark: 'mole' }],
        [{ hairColor: '#1c1917,#ec4899' }, { hairColor: '#1c1917' }]
    ];
    for (const [app, game] of cases) for (const [key, value] of Object.entries(game)) assert.equal(recanto(app)[key], value, JSON.stringify(app));
    // Toda peça nova chega ao jogo como uma que ele tem.
    for (const [key, id] of NEW_PIECES) { const raw = lookFromAvatar(lookToCharacter(wearing(key, id))); for (const field of ['hair', 'facialHair', 'glasses', 'freckles', 'blush', 'mark']) if (raw[field]) assert.equal(cleanLook(raw)[field], raw[field], id); }
});

test('careca no app começa careca no Recanto', () => {
    assert.equal(lookFromAvatar(lookToCharacter({ ...DEFAULT_LOOK, topVariant: '' })).hair, 'bald');
    assert.equal(lookFromAvatar(lookToCharacter({ ...DEFAULT_LOOK, topVariant: 'bun' })).hair, 'bun');
});
