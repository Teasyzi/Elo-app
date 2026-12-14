import * as THREE from 'three';
import { easeBetween } from './pair-motion.js';

// Aplica as poses depois da animação base, nos ossos que os dois corpos têm em comum.
export function createPartnerArms(bones) {
    const original = new Map();
    const source = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3();
    const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), hand = new THREE.Vector3();
    const direction = new THREE.Vector3(), bend = new THREE.Vector3(), joint = new THREE.Vector3(), contact = new THREE.Vector3();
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
        tilt(lean, headTilt = 0) {
            const chest = bones.get('Chest') || bones.get('Torso');
            if (!chest) return;
            if (!original.has(chest)) original.set(chest, chest.quaternion.clone());
            chest.rotateX(lean);
            const head = bones.get('Head');
            if (head && headTilt) {
                if (!original.has(head)) original.set(head, head.quaternion.clone());
                head.rotateZ(headTilt);
            }
        },
        reach(side, point, weight = 1, pole) {
            const upper = bones.get('UpperArm' + side);
            const lower = bones.get('LowerArm' + side);
            const wrist = bones.get('Wrist' + side);
            if (!upper || !lower || !wrist || weight <= 0) return;
            if (!pole) {
                steer(upper, lower, point, weight);
                steer(lower, wrist, point, weight);
                return;
            }
            upper.getWorldPosition(shoulder);
            lower.getWorldPosition(elbow);
            wrist.getWorldPosition(hand);
            const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(hand);
            direction.copy(point).sub(shoulder);
            const length = direction.length();
            if (Math.min(a, b, length) < 0.001) return;
            direction.divideScalar(length);
            const d = THREE.MathUtils.clamp(length, Math.abs(a - b) + 0.001, a + b - 0.001);
            const along = (a * a - b * b + d * d) / (2 * d);
            // Mantém o cotovelo fora do tronco enquanto a mão alcança as costas ou a mão do par.
            bend.copy(pole).addScaledVector(direction, -pole.dot(direction));
            if (bend.lengthSq() < 0.001) bend.set(0, -1, 0).addScaledVector(direction, direction.y);
            if (bend.lengthSq() < 0.001) bend.set(1, 0, 0).addScaledVector(direction, -direction.x);
            joint.copy(shoulder).addScaledVector(direction, along).addScaledVector(bend.normalize(), Math.sqrt(Math.max(0, a * a - along * along)));
            contact.copy(shoulder).addScaledVector(direction, d);
            steer(upper, lower, joint, weight);
            steer(lower, wrist, contact, weight);
        }
    };
}

const midpoint = new THREE.Vector3(), hugPoint = new THREE.Vector3(), armPole = new THREE.Vector3();
export function hugSample(elapsedMs, leader) {
    const start = leader ? 440 : 510;
    const reach = easeBetween(start, 1190, elapsedMs) * (1 - easeBetween(2410, 2990, elapsedMs));
    return [reach, reach * 0.15];
}

export function posePairCharacter(character, other, kind, pair) {
    if (!character?.reachPartner || !other || !character.group.visible) return;
    const { position, rotation } = character.group;
    const dx = other.x - position.x, dz = other.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 1.9 || distance < 0.15) return;
    if (kind === 'hug') {
        const [weight, lean] = hugSample(performance.now() - (pair?.since ?? 0), pair?.leader);
        const close = 1 - easeBetween(0.62, 1.0, distance);
        character.leanPartner?.(lean * close, -0.17 * weight * close);
        const forwardX = dx / distance, forwardZ = dz / distance;
        const rightX = Math.cos(rotation.y), rightZ = -Math.sin(rotation.y);
        for (const [side, sign] of [['L', 1], ['R', -1]]) {
            const across = 0.11 * sign;
            const height = side === 'L' ? 1.0 : 0.86;
            hugPoint.set(other.x + forwardX * 0.04 + rightX * across, other.y + height,
                other.z + forwardZ * 0.04 + rightZ * across);
            armPole.set(rightX * sign, -0.68, rightZ * sign);
            character.reachPartner(side, hugPoint, weight * close, armPole);
        }
        return;
    }
    const side = dx * Math.cos(rotation.y) - dz * Math.sin(rotation.y) >= 0 ? 'L' : 'R';
    midpoint.set(position.x + dx / 2, (position.y + other.y) / 2 + (character.sitting ? 0.53 : 0.9), position.z + dz / 2);
    const forwardX = Math.sin(rotation.y), forwardZ = Math.cos(rotation.y);
    // As duas mãos miram o mesmo ponto, levemente à frente do quadril.
    if (!character.sitting) { midpoint.x += forwardX * 0.10; midpoint.z += forwardZ * 0.10; }
    armPole.set(-forwardX * 0.45, -1, -forwardZ * 0.45);
    character.reachPartner(side, midpoint, 1, armPole);
}
