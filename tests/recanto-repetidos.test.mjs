// Repetidos do cenário: só as cópias que aparecem (ou fazem sombra no que aparece) vão para a placa de vídeo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInstanceCuller, limitInstances, trackInstances } from '../src/recanto/instance-cull.js';

const lot = xs => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), xs.length);
  xs.forEach((x, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0)));
  trackInstances(mesh);
  return mesh;
};
const shown = mesh => { const m = new THREE.Matrix4(); return Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return m.elements[12]; }); };
// Câmera olhando para baixo em x, vendo uns 10 m para cada lado.
const cameraAt = x => { const c = new THREE.PerspectiveCamera(90, 1, 0.1, 100); c.position.set(x, 10, 0); c.up.set(0, 0, -1); c.lookAt(x, 0, 0); return c; };
const world = (...meshes) => { const scene = new THREE.Scene(); scene.add(...meshes); return scene; };

test('desenha só as cópias que aparecem', () => {
  const trees = lot([-40, -5, 0, 5, 40]), culler = createInstanceCuller(world(trees));
  culler.update(cameraAt(0));
  assert.deepEqual(shown(trees), [-5, 0, 5]);
  culler.update(cameraAt(40));
  assert.deepEqual(shown(trees), [40]);
  culler.update(cameraAt(0));
  assert.deepEqual(shown(trees), [-5, 0, 5], 'as que saíram voltam');
});

test('câmera parada não manda nada de novo para a placa de vídeo', () => {
  const trees = lot([-40, 0]), culler = createInstanceCuller(world(trees));
  culler.update(cameraAt(0));
  const version = trees.instanceMatrix.version;
  culler.update(cameraAt(0)); culler.update(cameraAt(0.1)); culler.update(cameraAt(3));
  assert.equal(trees.instanceMatrix.version, version);
});

test('quem está fora da tela mas faz sombra perto continua', () => {
  const trees = lot([-40, 0, 18]), culler = createInstanceCuller(world(trees));
  trees.castShadow = true;
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.position.set(18, 20, 0); sun.target.position.set(18, 0, 0); sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
  culler.update(cameraAt(0), sun);
  assert.deepEqual(shown(trees), [0, 18]);
  trees.castShadow = false; culler.changed();
  culler.update(cameraAt(0), sun);
  assert.deepEqual(shown(trees), [0]);
});

test('limite do capim conta as primeiras cópias, apareçam ou não', () => {
  const grass = lot([0, 40, 1, 2]), culler = createInstanceCuller(world(grass));
  limitInstances(grass, 3); culler.update(cameraAt(0));
  assert.deepEqual(shown(grass), [0, 1]);
  limitInstances(grass, 10); culler.changed(); culler.update(cameraAt(0));
  assert.deepEqual(shown(grass), [0, 1, 2]);
});

test('lote refeito (a plantação mudou) aparece na atualização seguinte, com a câmera parada', () => {
  const crops = lot([0, 1, 2]), culler = createInstanceCuller(world(crops));
  culler.update(cameraAt(0));
  crops.count = 2; crops.setMatrixAt(0, new THREE.Matrix4().makeTranslation(4, 0, 0)); crops.setMatrixAt(1, new THREE.Matrix4().makeTranslation(60, 0, 0));
  trackInstances(crops);
  culler.update(cameraAt(0));
  assert.deepEqual(shown(crops), [4]);
});

test('vale dentro de um grupo fora da origem, como a vila', () => {
  const trees = lot([-40, 0, 40]), group = new THREE.Group(); group.position.set(100, 0, 0); group.add(trees);
  const culler = createInstanceCuller(world(group));
  culler.update(cameraAt(100));
  assert.deepEqual(shown(trees), [0]);
});
