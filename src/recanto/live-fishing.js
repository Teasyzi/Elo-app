import * as THREE from 'three';
import { RECANTO_CATCH } from '../../shared/recanto-fishing.js';
import { thing } from './things.js';

export function createPartnerFishing(scene) {
    const group = new THREE.Group();
    scene.add(group);
    const float = thing('FishFloat', { group, seeThrough: true });
    const vertices = new Float32Array(18);
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: '#f7f3e8' }));
    line.frustumCulled = false;
    group.add(line);
    group.visible = false;
    const tip = new THREE.Vector3();
    let kind, catchModel;
    return {
        frame(character, fishing, time) {
            group.visible = !!fishing;
            character?.rod?.(fishing ? { swing: fishing.swing, pitch: fishing.pitch } : null);
            if (!fishing) return;
            const [x, y, z] = fishing.bob;
            if (kind !== fishing.got) {
                if (catchModel) group.remove(catchModel);
                kind = fishing.got;
                const spec = RECANTO_CATCH.find(fish => fish.id === kind);
                catchModel = spec ? thing(spec.model, { group, seeThrough: true, scale: 1.65 }) : null;
            }
            if (catchModel) {
                catchModel.position.set(x, y, z);
                catchModel.rotation.y = time / 700;
            }
            float.position.set(x, y, z);
            float.visible = fishing.shown && !catchModel;
            line.visible = fishing.shown && !!character.rodTip?.(tip);
            if (line.visible) {
                for (let i = 0; i < 6; i++) {
                    const k = i / 5, offset = i * 3;
                    vertices[offset] = tip.x + (x - tip.x) * k;
                    vertices[offset + 1] = tip.y + (y + 0.15 - tip.y) * k - 0.2 * k * (1 - k);
                    vertices[offset + 2] = tip.z + (z - tip.z) * k;
                }
                geometry.attributes.position.needsUpdate = true;
            }
        },
        hide() { group.visible = false; },
        dispose() { scene.remove(group); geometry.dispose(); line.material.dispose(); }
    };
}
