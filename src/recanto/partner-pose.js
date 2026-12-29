import * as THREE from 'three';
import { danceAt, easeBetween, hugAt, kissAt } from './pair-motion.js';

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
        // Gira um osso em volta de um eixo do mundo.
        turn(name, axis, angle) {
            const bone = bones.get(name);
            if (!bone?.parent || !angle) return;
            if (!original.has(bone)) original.set(bone, bone.quaternion.clone());
            bone.parent.getWorldQuaternion(parent).invert();
            direction.copy(axis).applyQuaternion(parent).normalize();
            bone.quaternion.premultiply(turn.setFromAxisAngle(direction, angle));
            bone.updateWorldMatrix(false, true);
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

const UP = new THREE.Vector3(0, 1, 0);
const SIDES = [['L', 1], ['R', -1]]; // a esquerda do boneco é o +X dele
const ahead = who => new THREE.Vector3(Math.sin(who.yaw), 0, Math.cos(who.yaw));
const leftOf = who => new THREE.Vector3(Math.cos(who.yaw), 0, -Math.sin(who.yaw));
// Ponto em volta de uma pessoa: para a esquerda dela, altura e para a frente dela.
const around = (who, left, height, front) => new THREE.Vector3(
    who.x + Math.cos(who.yaw) * left + Math.sin(who.yaw) * front, (who.y || 0) + height,
    who.z - Math.sin(who.yaw) * left + Math.cos(who.yaw) * front);
const elbow = (who, left, height, front) => around({ x: 0, y: 0, z: 0, yaw: who.yaw }, left, height, front);

function hug(body, t, me, other, first) {
    const { hold, sway } = hugAt(t), front = ahead(me), side = leftOf(me);
    body.turn('Abdomen', side, 0.10 * hold);
    body.turn('Chest', front, -0.2 * hold + sway * 0.05);
    body.turn('Chest', side, 0.10 * hold);
    body.turn('Head', front, 0.05 * hold);
    body.turn('Head', side, 0.16 * hold);
    body.turn('Head', UP, 0.25 * hold);
    // Um abraça por cima dos ombros; o outro, pela cintura, com tapinhas nas costas.
    const pat = first ? 0 : 0.025 * Math.max(0, Math.sin((t - 1.6) * Math.PI / 0.32)) * (t > 1.9 && t < 3.1 ? 1 : 0);
    const height = first ? 0.95 : 0.76, bend = first ? 0.25 : -0.5;
    body.reach('L', around(other, -0.10, height + 0.02, -0.11 - pat), hold, elbow(me, 1, bend, -0.1));
    body.reach('R', around(other, 0.10, height - 0.07, -0.11), hold, elbow(me, -1, bend, -0.1));
    return hold > 0.6 ? 'blink' : 'happy';
}

function kiss(body, t, me, other, first) {
    const { hands, kiss: near } = kissAt(t), front = ahead(me), side = leftOf(me);
    body.turn('Hips', side, 0.07 * near);
    body.turn('Abdomen', side, 0.08 * near);
    body.turn('Chest', side, 0.08 * near);
    body.turn('Head', side, (first ? -0.26 : -0.18) * near);
    body.turn('Head', front, 0.13 * near);
    if (first) { // quem convidou fica na ponta do pé e levanta o outro
        body.turn('UpperLegL', side, 0.18 * near);
        body.turn('LowerLegL', side, 1.25 * near);
    }
    for (const [name, sign] of SIDES) {
        const point = around(me, 0.15 * sign, 0.70, 0).lerp(around(other, -0.15 * sign, 0.70, 0), 0.5);
        body.reach(name, point.addScaledVector(front, -0.025), hands, elbow(me, sign * 0.5, -1, -0.3));
    }
    return near > 0.45 ? 'blink' : 'happy';
}

function dance(body, t, me, other, first) {
    const { closed, loose, spinner, holder, beat } = danceAt(t), self = first ? 0 : 1;
    const front = ahead(me), side = leftOf(me), swing = Math.sin(beat * Math.PI), step = (first ? 1 : -1) * swing * closed;
    const together = closed * (1 - loose), holds = holder === self, spins = spinner === self;
    for (const [name, sign] of SIDES) {
        const knee = Math.max(0, step * sign);
        body.turn('UpperLeg' + name, side, -0.42 * knee);
        body.turn('LowerLeg' + name, side, 0.75 * knee);
    }
    body.turn('Abdomen', side, -0.12 * together);
    body.turn('Head', side, 0.06 * together);
    body.turn('Hips', front, 0.05 * step);
    body.turn('Chest', front, -0.09 * step);
    body.turn('Head', front, 0.05 * step + (holds ? 0.1 : -0.1) * together);
    // Mãos soltas: quem gira abre os braços, o outro bate palma no tempo da música.
    const clap = 0.03 + 0.09 * Math.abs(Math.cos(beat * Math.PI));
    for (const [name, sign] of SIDES) {
        const out = holds === (sign < 0); // juntos: uma mão estendida para o lado, a outra no braço ou na cintura do par
        const point = out ? around(me, sign * 0.38, 0.97 + 0.04 * swing, 0.25)
            : holds ? around(other, -0.17, 0.92, 0.04) : around(other, 0.13, 0.76, 0.02);
        point.lerp(spins ? around(me, sign * 0.42, 0.92, 0.04) : around(me, sign * clap, 0.93, 0.27), loose);
        const bend = (out ? elbow(me, sign * 0.6, -1, -0.3) : elbow(me, sign * 0.8, -0.8, 0)).lerp(elbow(me, sign * 0.7, -0.9, -0.15), loose);
        body.reach(name, point, closed, bend);
    }
    return 'happy';
}

function hands(body, t, me, other, first, { swing = 0, seated = false }) {
    const dx = other.x - me.x, dz = other.z - me.z, sign = dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw) >= 0 ? 1 : -1;
    const hold = easeBetween(0.25, 0.85, t) * (1 - easeBetween(0.95, 1.4, Math.hypot(dx, dz)));
    const point = new THREE.Vector3(me.x + dx / 2, ((me.y || 0) + (other.y || 0)) / 2 + (seated ? 0.53 : 0.63) + Math.abs(swing) * 0.25, me.z + dz / 2);
    point.addScaledVector(ahead(me), seated ? 0 : 0.03 + swing);
    body.reach(sign > 0 ? 'L' : 'R', point, hold, elbow(me, sign * 0.2, -1, -0.5));
    // De vez em quando um olha para o outro e sorri.
    const at = t % 9, look = (from, to) => easeBetween(from, from + 0.45, at) - easeBetween(to, to + 0.5, at);
    const glance = (first ? look(0.1, 1.6) + look(3.6, 5.4) : look(0.3, 1.4) + look(4.2, 6.2)) * hold;
    body.turn('Head', UP, sign * 0.6 * glance);
    body.turn('Head', ahead(me), -sign * 0.08 * glance);
    return glance > 0.5 ? 'happy' : '';
}

const POSES = { hug, kiss, dance, hands };

// view: { kind, t, weight, swing }. me e other: { x, y, z, yaw } de quem recebe a pose e do par. first: foi quem convidou.
// weight solta o gesto aos poucos quando alguém para no meio.
export function poseCouple(character, view, me, other, first) {
    const pose = POSES[view.kind], weight = view.weight ?? 1;
    if (!pose || !character?.reachPartner || !me || !other || !character.group.visible) return;
    const body = {
        turn: (name, axis, angle) => character.turnPartner(name, axis, angle * weight),
        reach: (side, point, hold, bend) => character.reachPartner(side, point, hold * weight, bend)
    };
    const mood = pose(body, view.t, me, other, first, view);
    if (mood && weight > 0.5) character.face?.express(mood, 0.25);
}
