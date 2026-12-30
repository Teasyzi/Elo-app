// Luminária de estrela: a que cai do céu na surpresa do dia (surpresa.js). Não vem do Blender nem se compra: é a mesma
// estrela da fazenda, pendurada num pé de madeira. Devolve o que os outros móveis devolvem (modelParts, em world-assets.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { starShape } from './segredo-achados.js';

let lamp = null;
export function starLamp() {
    if (lamp) return lamp;
    const one = list => mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)));
    const hook = new THREE.CatmullRomCurve3([[-0.13, 0.05, 0], [-0.17, 0.45, 0], [-0.15, 0.84, 0], [-0.04, 0.99, 0], [0.06, 0.94, 0], [0.07, 0.87, 0]].map(p => new THREE.Vector3(...p)));
    const parts = [
        [one([new THREE.CylinderGeometry(0.2, 0.22, 0.06, 28).translate(0, 0.03, 0), new THREE.TubeGeometry(hook, 28, 0.017, 7)]), new THREE.MeshLambertMaterial({ color: '#9a6a43' })],
        [new THREE.CylinderGeometry(0.006, 0.006, 0.1, 5).translate(0.07, 0.83, 0), new THREE.MeshLambertMaterial({ color: '#e11d48' })],
        [starShape(0.66).rotateZ(0.12).translate(0.07, 0.56, 0), new THREE.MeshLambertMaterial({ color: '#ffe27a', emissive: '#ffb52e', emissiveIntensity: 0.6 })]
    ].map(([geometry, material]) => ({ geometry, material, matrix: new THREE.Matrix4() }));
    const box = new THREE.Box3();
    parts.forEach(({ geometry }) => { geometry.computeBoundingBox(); box.union(geometry.boundingBox); });
    return lamp = { parts, box, real: true };
}
