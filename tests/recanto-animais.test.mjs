import test from 'node:test';
import assert from 'node:assert/strict';
import { RECANTO_ANIMAL_IDS, RECANTO_ANIMAL_NAME_MAX, animalNameTaken, cleanAnimalName, cleanAnimals, suggestAnimalName } from '../shared/recanto-animals.js';
import { cleanVisitBatch } from '../shared/recanto-visits.js';

const animal = (n, s = 'chicken', extra = {}) => ({ s, n, h: 0, f: 0, p: 0, ...extra });

test('nome do animal: tira espaços sobrando e quebras, e respeita o limite', () => {
    assert.equal(cleanAnimalName('  Dona \n  Cocó '), 'Dona Cocó');
    assert.equal(cleanAnimalName('   '), '');
    assert.equal(cleanAnimalName(undefined), '');
    assert.equal([...cleanAnimalName('a'.repeat(40))].length, RECANTO_ANIMAL_NAME_MAX);
});

test('nome só de emojis não é cortado ao meio e cabe no que o save e o Worker guardam', () => {
    const name = cleanAnimalName('🐥'.repeat(14));
    assert.ok(name.length <= 20 && [...name].every(c => c === '🐥'));
    assert.equal(cleanAnimals([animal(name)])[0].n, name);
    assert.deepEqual(cleanVisitBatch({ pet: [name] }).pet, [name]);
});

test('nomes não se repetem, nem entre espécies, nem mudando maiúsculas', () => {
    const list = [animal('Pipoca'), animal('Mimosa', 'cow')];
    assert.ok(animalNameTaken('pipoca', list));
    assert.ok(animalNameTaken('MIMOSA', list));
    assert.ok(!animalNameTaken('Pipoca', list, list[0])); // o próprio animal pode ficar com o nome que tem
    assert.ok(!animalNameTaken('Cocada', list));
});

test('sugestão nunca repete um nome em uso', () => {
    RECANTO_ANIMAL_IDS.forEach(id => {
        const list = [];
        for (let i = 0; i < 30; i++) { const n = suggestAnimalName(id, list); assert.ok(!animalNameTaken(n, list), n); list.push(animal(n, id)); }
    });
});

test('a personalidade guardada volta do save; uma desconhecida sai', () => {
    const [a, b, c] = cleanAnimals([animal('A', 'chicken', { t: 'calm' }), animal('B', 'chicken', { t: 'x' }), animal('C')]);
    assert.equal(a.t, 'calm');
    assert.ok(!('t' in b) && !('t' in c));
});
