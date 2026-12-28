// Repetidos do cenário (árvores, flores, plantações). O Three só descarta o lote inteiro, e um lote espalhado pela
// fazenda nunca sai todo da tela: quase tudo que ia para a placa de vídeo estava fora dela. Aqui cada cópia é
// conferida, e só vão as que aparecem ou fazem sombra no que aparece.

import * as THREE from 'three';

const MARGIN = 1.5;                  // folga em metros, para a câmera andar um pouco sem conferir tudo de novo
const MOVED = 0.5, TURNED = 0.00008; // meio metro; TURNED: 1 − cosseno de meio giro de 1,5 grau (a folga cobre até 35 m)
const LOOK_FOR_NEW = 60;             // de quantos em quantos quadros procura lotes novos na cena
const matrix = new THREE.Matrix4(), sphere = new THREE.Sphere();

// Guarda todas as cópias do lote. Chame de novo sempre que mudar as matrizes ou a quantidade.
export function trackInstances(mesh) {
    const total = mesh.count, old = mesh.userData.instances;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const spheres = new Float32Array(total * 4);
    for (let i = 0; i < total; i++) {
        mesh.getMatrixAt(i, matrix);
        sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix);
        spheres.set([sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius], i * 4);
    }
    mesh.userData.instances = { total, spheres, all: mesh.instanceMatrix.array.slice(0, total * 16), limit: old?.limit ?? Infinity, shown: null };
}

// Só as `n` primeiras podem aparecer (capim: a qualidade escolhe quanto).
export function limitInstances(mesh, n) {
    if (mesh.userData.instances) mesh.userData.instances.limit = n;
}

const sees = (frustum, center, reach) => frustum.planes.every(p => p.distanceToPoint(center) >= -reach);

function show(mesh, view, shade) {
    const lot = mesh.userData.instances, n = Math.min(lot.total, lot.limit), list = [];
    const zones = mesh.castShadow && shade ? [view, shade] : [view];
    for (let i = 0; i < n; i++) {
        sphere.center.fromArray(lot.spheres, i * 4);
        sphere.radius = lot.spheres[i * 4 + 3];
        sphere.applyMatrix4(mesh.matrixWorld);
        if (zones.some(zone => sees(zone, sphere.center, sphere.radius + MARGIN))) list.push(i);
    }
    if (lot.shown?.length === list.length && list.every((v, k) => v === lot.shown[k])) return;
    lot.shown = list;
    const array = mesh.instanceMatrix.array;
    list.forEach((i, k) => { for (let e = 0; e < 16; e++) array[k * 16 + e] = lot.all[i * 16 + e]; });
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
}

// Um por cena. update() antes de cada desenho; changed() quando muda algo que a câmera não conta (qualidade, sombra).
export function createInstanceCuller(scene) {
    const view = new THREE.Frustum(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), lens = new THREE.Matrix4();
    const lightAt = new THREE.Vector3(), focus = new THREE.Vector3(), scale = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion();
    let meshes = [], age = Infinity, stale = true;
    const collect = () => {
        const found = [];
        scene.traverse(o => { if (o.userData.instances) found.push(o); });
        if (found.length !== meshes.length || found.some((m, i) => m !== meshes[i])) stale = true;
        meshes = found;
        age = 0;
    };
    const moved = (camera, light) => {
        camera.updateMatrixWorld();
        camera.matrixWorld.decompose(p, q, scale);
        if (!stale && p.distanceTo(at) < MOVED && 1 - Math.abs(q.dot(turn)) < TURNED && lens.equals(camera.projectionMatrix)
            && (!light || (light.position.distanceTo(lightAt) < MOVED && light.target.position.distanceTo(focus) < MOVED))) return false;
        at.copy(p); turn.copy(q); lens.copy(camera.projectionMatrix);
        if (light) { lightAt.copy(light.position); focus.copy(light.target.position); }
        return true;
    };
    return {
        changed() { stale = true; age = Infinity; },
        update(camera, light = null) {
            if (++age > LOOK_FOR_NEW) collect();
            const all = moved(camera, light);
            if (!all && meshes.every(m => m.userData.instances.shown)) return;
            view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
            let shade = null;
            if (light?.castShadow) {
                light.updateMatrixWorld(); light.target.updateMatrixWorld();
                light.shadow.updateMatrices(light);
                shade = light.shadow.getFrustum();
            }
            stale = false;
            meshes.forEach(m => {
                if (!all && m.userData.instances.shown) return;
                m.updateWorldMatrix(true, false);
                show(m, view, shade);
            });
        }
    };
}
