// Visual do personagem (aba "Personagem" do guarda-roupa): opções, limpeza do save e sorteio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { LOOK_MODELS, LOOK_SECTIONS, changeLook, cleanLook, lookOptions, lookValue, shuffleLook } from '../src/recanto/look.js';
import { defaultRecantoLook } from '../src/recanto/appearance.js';
import { ELO_HEADS_BY_BODY, ELO_OUTFITS } from '../src/recanto/elo-catalog.js';
import { migrateFarmState } from '../src/recanto/farm-model.js';

const MODELS = new URL('../public/recanto/models/elo/', import.meta.url), PHOTOS = new URL('../public/recanto/looks/', import.meta.url);
const field = key => LOOK_SECTIONS.flatMap(s => s.fields).find(f => f.key === key);

test('toda opção com foto tem modelo e miniatura', () => {
    for (const section of LOOK_SECTIONS) for (const f of section.fields.filter(f => f.as === 'cards')) for (const body of ['m', 'f']) {
        if (section.only && !section.only({ body })) continue;
        for (const [value] of lookOptions(f, { body })) {
            assert.ok(existsSync(new URL(`${f.key}-${value}-${body}.webp`, PHOTOS)), `miniatura ${f.key} ${value} ${body}`);
            const file = value === 'none' ? '' : f.key === 'hair' ? `head-${value}${ELO_HEADS_BY_BODY.has(value) ? `-${body}` : ''}` : f.key === 'facialHair' ? `beard-${value}` : f.key === 'glasses' ? `glasses-${value}` : `${body}-${value}`;
            if (file) assert.ok(existsSync(new URL(`${file}.glb`, MODELS)), file);
        }
    }
    for (const [key, models] of Object.entries(LOOK_MODELS)) assert.deepEqual([...models].sort(), field(key).options.map(o => o[0]).filter(id => id !== 'none').sort(), key);
    for (const body of ['m', 'f']) assert.deepEqual([...ELO_OUTFITS[body]].sort(), lookOptions(field('top'), { body }).map(o => o[0]).sort());
});

test('o save só guarda o que existe e não perde o visual antigo', () => {
    const old = { ...defaultRecantoLook(), hairColor: '#2C1B18', facialHair: 'moustache', facialHairColor: '#3060ff', pantsColor: '#112233', wear: { head: 'm-king' } };
    const clean = cleanLook(old);
    assert.equal(clean.hairColor, '#2c1b18');
    assert.equal(clean.facialHair, 'moustache');
    assert.equal(clean.pantsCustom, false);
    assert.deepEqual(clean.wear, { head: 'm-king' });
    const bad = cleanLook({ ...old, hair: '<img>', hairColor: 'red', eyes: 7, mark: 'x', skin: '', lips: 'url(x)', extra: 'a' });
    assert.equal(bad.hair, 'short'); assert.equal(bad.hairColor, '#4a312c'); assert.equal(bad.eyes, 'default'); assert.equal(bad.mark, 'none'); assert.equal(bad.skin, '#edb98a'); assert.equal(bad.lips, '');
    assert.equal('extra' in bad, false);
    assert.equal(cleanLook(null), null);
    assert.deepEqual(cleanLook(clean), clean);
    assert.equal(migrateFarmState({ v: 2, look: { ...old, hair: 'mohawk', mark: 'stars' } }).look.hair, 'mohawk');
});

test('mudar um campo', () => {
    const look = cleanLook({ ...defaultRecantoLook(), hairColor: '#3060ff', facialHair: 'moustache', facialHairColor: '#3060ff' });
    assert.equal(changeLook(look, 'facialHair', 'none').facialHair, 'none');
    assert.equal(lookValue(look, 'facialHairColor'), '');
    const brown = changeLook(look, 'hairColor', '#4a312c'); // a barba da cor do cabelo acompanha
    assert.equal(brown.facialHairColor, '');
    const own = changeLook(changeLook(look, 'facialHairColor', '#1f1a1c'), 'hairColor', '#4a312c');
    assert.equal(own.facialHairColor, '#1f1a1c');
    assert.equal(changeLook(look, 'hairColor', '#abcdef').hairColor, '#abcdef'); // cor livre
    assert.equal(changeLook(look, 'hairColor', 'azul'), null);
    assert.equal(changeLook(look, 'hair', '#abcdef'), null);
    assert.equal(changeLook(look, 'wear', 'x'), null);
    const pants = changeLook(look, 'pantsColor', '#2b2f3a');
    assert.equal(lookValue(pants, 'pantsColor'), '#2b2f3a');
    assert.equal(lookValue(changeLook(pants, 'pantsColor', ''), 'pantsColor'), '');
});

test('o sorteio sai sempre válido e mantém corpo e pele', () => {
    let seed = 1; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 200; i++) {
        const look = cleanLook({ ...defaultRecantoLook(), body: i % 2 ? 'f' : 'm', skin: '#9b5e3c' }), next = shuffleLook(look, random);
        assert.deepEqual(cleanLook(next), next);
        assert.equal(next.body, look.body); assert.equal(next.skin, look.skin);
        if (next.body === 'f') assert.equal(next.facialHair, 'none');
        assert.ok(ELO_OUTFITS[next.body].includes(next.top));
    }
});
