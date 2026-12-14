import * as THREE from 'three';
import hug from './hug-pose.json' with { type: 'json' };

// Aplica as poses depois da animação base, nos ossos que os dois corpos têm em comum.
export function createPartnerArms(bones) {
    const original = new Map();
    const source = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3();
    const turn = new THREE.Quaternion(), parent = new THREE.Quaternion();
    function steer(bone, wrist, point, weight) {
        if (!bone?.parent || !wrist) return;
        if (!original.has(bone)) original.set(bone, bone.quaternion.clone());
        bone.getWorldPosition(from);
        wrist.getWorldPosition(source).sub(from);
        target.copy(point).sub(from);
        if (source.lengthSq() < 0.0001 || target.lengthSq() < 0.0001) return;
        bone.parent.getWorldQuaternion(parent).invert();
        source.normalize().applyQuaternion(parent);
        target.normalize().applyQuaternion(parent);
        turn.setFromUnitVectors(source, target);
        bone.quaternion.slerp(turn.multiply(bone.quaternion), weight);
        bone.updateWorldMatrix(false, true);
    }
    return {
        reset() {
            for (const [bone, rotation] of original) bone.quaternion.copy(rotation);
            original.clear();
        },
        tilt(lean) {
            const chest = bones.get('Chest') || bones.get('Torso');
            if (!chest) return;
            if (!original.has(chest)) original.set(chest, chest.quaternion.clone());
            chest.rotateX(lean);
        },
        reach(side, point, weight = 1) {
            const wrist = bones.get('Wrist' + side);
            steer(bones.get('UpperArm' + side), wrist, point, weight);
            steer(bones.get('LowerArm' + side), wrist, point, weight * 0.85);
        }
    };
}

const midpoint = new THREE.Vector3(), hugPoint = new THREE.Vector3();
export function hugSample(elapsedMs, leader) {
    const samples = leader ? hug.lead : hug.follow;
    const index = Math.max(0, Math.min(samples.length - 1, elapsedMs / 1000 * hug.fps / hug.stride));
    const first = Math.floor(index), next = Math.min(samples.length - 1, first + 1);
    const t = index - first;
    return samples[first].map((value, axis) => value + (samples[next][axis] - value) * t);
}

export function posePairCharacter(character, other, kind, pair) {
    if (!character?.reachPartner || !other || !character.group.visible) return;
    const { position, rotation } = character.group;
    const dx = other.x - position.x, dz = other.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 1.9 || distance < 0.15) return;
    if (kind === 'hug') {
        const [weight, lean] = hugSample(performance.now() - (pair?.since || 0), pair?.leader);
        character.leanPartner?.(lean);
        const across = Math.sin(rotation.y), forward = Math.cos(rotation.y);
        for (const [side, sign] of [['L', 1], ['R', -1]]) {
            hugPoint.set(other.x + forward * sign * 0.24, other.y + (side === 'L' ? 1.28 : 1.13), other.z - across * sign * 0.24);
            character.reachPartner(side, hugPoint, weight * 0.95);
        }
        return;
    }
    const side = dx * Math.cos(rotation.y) - dz * Math.sin(rotation.y) >= 0 ? 'L' : 'R';
    midpoint.set(position.x + dx / 2, (position.y + other.y) / 2 + (character.sitting ? 0.53 : 0.9), position.z + dz / 2);
    character.reachPartner(side, midpoint, 0.95);
}
