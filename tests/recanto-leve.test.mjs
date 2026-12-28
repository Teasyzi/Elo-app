// Moradores de longe: menos triângulos, com os mesmos pontos, materiais e contorno.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { lightGeometry } from '../src/recanto/character-light.js';

// Duas bolas com muitos triângulos (corpo e rosto) e um botão pequeno, num índice só, como o boneco.
const doll = () => {
  const balls = [[0.4, 0, 48], [0.2, 0.7, 32], [0.03, 1, 3]].map(([r, y, n]) => new THREE.SphereGeometry(r, n, n).translate(0, y, 0));
  const position = [], normal = [], index = [], ends = [];
  balls.forEach(b => { const v0 = position.length / 3; position.push(...b.attributes.position.array); normal.push(...b.attributes.normal.array); index.push(...[...b.index.array].map(i => i + v0)); ends.push(index.length); });
  const g = new THREE.BufferGeometry(), n = position.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(0.5), 3)); g.setAttribute('cloth', new THREE.BufferAttribute(new Int8Array(n * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1));
  ends.forEach((end, k) => g.addGroup(k ? ends[k - 1] : 0, end - (k ? ends[k - 1] : 0), k));
  return { g, ends };
};

test('a versão de longe tem até um terço dos triângulos, com os mesmos pontos', async () => {
  const { g, ends } = doll(), { body } = await lightGeometry(g, ends[1]);
  assert.ok(body.index.count < g.index.count / 3, `${body.index.count} de ${g.index.count}`);
  assert.equal(body.index.count % 3, 0);
  assert.equal(body.attributes.position, g.attributes.position);
  assert.equal(body.attributes.cloth, g.attributes.cloth);
  assert.ok(body.index.array.every(i => i < g.attributes.position.count));
});

test('cada material continua com o seu pedaço, e o pequeno fica inteiro', async () => {
  const { g, ends } = doll(), { body } = await lightGeometry(g, ends[1]);
  assert.deepEqual(body.groups.map(x => x.materialIndex), [0, 1, 2]);
  assert.equal(body.groups.reduce((s, x) => s + x.count, 0), body.index.count);
  assert.equal(body.groups[2].count, g.groups[2].count);
  const owner = i => (i < 49 * 49 ? 0 : i < 49 * 49 + 33 * 33 ? 1 : 2);
  body.groups.forEach(({ start, count, materialIndex }) => assert.ok(body.index.array.subarray(start, start + count).every(i => owner(i) === materialIndex)));
});

test('o contorno cobre só corpo e rosto', async () => {
  const { g, ends } = doll(), { body, shell } = await lightGeometry(g, ends[1]);
  assert.equal(shell.drawRange.count, body.groups[0].count + body.groups[1].count);
  assert.equal(shell.attributes.cloth, undefined);
});
