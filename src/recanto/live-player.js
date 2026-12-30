import * as THREE from 'three';
import { LIVE_EMOTES_ENABLED, interpolatePartner, isLiveEmote } from '../../shared/recanto-live.js';
import { cleanLook } from './look.js';
import { buildCharacter } from './character.js';
import { loadCharacter } from './character-gltf.js';
import { poseCouple } from './partner-pose.js';
import { createPartnerFishing } from './live-fishing.js';

export const BENCH_HANDS = { kind: 'hands', t: 3, seated: true };

export function createLivePlayer({ scene, host, camera, shadows }) {
    const name = document.createElement('span');
    name.className = 'recanto-live-name';
    name.hidden = true;
    host.appendChild(name);
    const projected = new THREE.Vector3();
    const angler = createPartnerFishing(scene, camera);
    let avatar, loading = 0, style = '', samples = [], alive = true;
    const showNameAt = ({ x, y, z, yaw, motion, rest }) => {
        // Deitado, o nome fica em cima da cabeça, no travesseiro; sentado, um pouco mais baixo.
        const lying = motion === 'sit' && rest ? 0.8 : 0;
        projected.set(x - Math.sin(yaw) * lying, y + (lying ? 1.05 : motion === 'sit' ? 1.75 : 2.05), z - Math.cos(yaw) * lying).project(camera);
        if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) {
            name.hidden = true;
            return;
        }
        name.hidden = false;
        name.style.left = (50 + 50 * projected.x) + '%';
        name.style.top = (50 - 50 * projected.y) + '%';
    };
    const placeAvatar = next => {
        if (avatar) { scene.remove(avatar.group); avatar.dispose(); }
        avatar = next;
        avatar.group.visible = false;
        scene.add(avatar.group);
        shadows();
    };
    function sample() {
        if (!samples.length) return null;
        const t = performance.now() - 150;
        while (samples.length > 2 && samples[1].time < t) samples.shift();
        const first = samples[0], next = samples[1] || first;
        return interpolatePartner(first.position, next.position, (t - first.time) / Math.max(1, next.time - first.time));
    }
    return {
        sample,
        appearance(profile) {
            name.textContent = profile.name || 'Seu amor';
            const look = cleanLook(profile.look);
            if (!look) return;
            const key = JSON.stringify(look);
            if (key === style) return;
            style = key;
            const version = ++loading;
            if (!avatar) {
                const placeholder = buildCharacter(look);
                placeholder.group.scale.setScalar(1.3);
                placeAvatar(placeholder);
            }
            loadCharacter(look).then(next => {
                if (!alive || version !== loading) next.dispose();
                else {
                    const old = avatar?.group;
                    if (old) { next.group.position.copy(old.position); next.group.rotation.copy(old.rotation); }
                    placeAvatar(next);
                }
            }).catch(() => {});
        },
        position(position) {
            const time = performance.now();
            samples.push({ time, position });
            if (samples.length > 14) samples.shift();
        },
        action(action, place, area) {
            if (!avatar || action.place !== place || action.area !== area) return;
            if (!LIVE_EMOTES_ENABLED && isLiveEmote(action)) return;
            if (action.name === 'Eat' && avatar.sitting) avatar.bite?.(); // na mesa só os braços se mexem
            else if (avatar.act) avatar.act(action.name, { speed: action.speed, upTo: action.upTo, prop: action.prop });
            else avatar.swing();
        },
        hide() {
            samples = [];
            if (avatar) avatar.group.visible = false;
            name.hidden = true;
            angler.hide();
        },
        // couple: a cena do gesto a dois neste quadro (game.js), com a pose de cada um; sem ela, vale a posição recebida.
        frame(place, area, online, active, dt, local, couple) {
            const time = performance.now();
            if (!avatar || !online || !samples.length) {
                name.hidden = true;
                angler.hide();
                if (avatar) avatar.group.visible = false;
                return;
            }
            if (!active) {
                const last = samples[samples.length - 1].position;
                const show = last.place === place && last.area === area;
                avatar.group.visible = show;
                angler.hide();
                if (!show) { name.hidden = true; return; }
                // A janela do par está inativa: congela o boneco no último ponto recebido.
                avatar.group.position.set(last.x, last.y, last.z);
                avatar.group.rotation.y = last.yaw;
                showNameAt(last);
                return;
            }
            const frame = couple ? { ...sample(), ...couple.other } : sample();
            const show = frame.place === place && frame.area === area;
            avatar.group.visible = show;
            name.hidden = true;
            if (!show) { angler.hide(); return; }
            const { x, y, z, yaw, motion } = frame;
            avatar.group.position.set(x, y, z);
            avatar.group.rotation.y = yaw;
            if (!!avatar.sitting !== (motion === 'sit')) avatar.sit?.(motion === 'sit');
            avatar.lie?.(motion === 'sit' && !!frame.rest, motion === 'sit' && frame.rest === 'sleep');
            if (motion === 'jump' && !avatar.liveJump) avatar.jumped?.();
            avatar.liveJump = motion === 'jump';
            angler.pose(avatar, frame.fishing);
            avatar.update(dt, motion === 'run' || motion === 'walk', motion === 'run' ? 1.35 : 0.5, {
                gait: motion === 'run' ? 'run' : 'walk', airborne: motion === 'jump', paired: !!couple, ...(couple ? { speed: frame.speed } : {})
            });
            angler.frame(avatar, frame.fishing, time / 1000, dt);
            if (couple) poseCouple(avatar, couple, frame, couple.me, !couple.leader);
            else if (LIVE_EMOTES_ENABLED && motion === 'sit' && frame.bench && local?.motion === 'sit' && local.bench) poseCouple(avatar, BENCH_HANDS, frame, local, true);
            // De rosto colado, o nome só atrapalha.
            if (!couple || couple.kind === 'hands') showNameAt(frame);
        },
        dispose() {
            alive = false;
            name.remove();
            angler.dispose();
            if (avatar) { scene.remove(avatar.group); avatar.dispose(); }
        }
    };
}
