import * as THREE from 'three';
import { interpolatePartner } from '../../shared/recanto-live.js';
import { cleanLook } from './look.js';
import { buildCharacter } from './character.js';
import { loadCharacter } from './character-gltf.js';
import { posePairCharacter } from './partner-pose.js';
import { createPartnerFishing } from './live-fishing.js';

export function createLivePlayer({ scene, host, camera, shadows }) {
    const name = document.createElement('span');
    name.className = 'recanto-live-name';
    name.hidden = true;
    host.appendChild(name);
    const projected = new THREE.Vector3();
    const angler = createPartnerFishing(scene);
    let avatar, loading = 0, style = '', samples = [], alive = true, dance = false;
    const placeAvatar = next => {
        if (avatar) { scene.remove(avatar.group); avatar.dispose(); }
        avatar = next;
        avatar.group.visible = false;
        scene.add(avatar.group);
        shadows();
    };
    return {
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
            if (avatar.act) avatar.act(action.name, { speed: action.speed, upTo: action.upTo, prop: action.prop });
            else avatar.swing();
        },
        hide() {
            samples = [];
            if (avatar) avatar.group.visible = false;
            name.hidden = true;
            angler.hide();
        },
        frame(place, area, active, dt, local, pair) {
            const time = performance.now();
            if (!avatar || !active || !samples.length) {
                name.hidden = true;
                angler.hide();
                if (avatar) avatar.group.visible = false;
                return;
            }
            const t = time - 150;
            while (samples.length > 2 && samples[1].time < t) samples.shift();
            const first = samples[0], next = samples[1] || first;
            const frame = interpolatePartner(first.position, next.position, (t - first.time) / Math.max(1, next.time - first.time));
            const show = frame.place === place && frame.area === area;
            avatar.group.visible = show;
            name.hidden = true;
            if (!show) { angler.hide(); return; }
            const { x, y, z, yaw, motion } = frame;
            avatar.group.position.set(x, y, z);
            avatar.group.rotation.y = yaw;
            if (!!avatar.sitting !== (motion === 'sit')) avatar.sit?.(motion === 'sit');
            if (motion === 'jump' && !avatar.liveJump) avatar.jumped?.();
            avatar.liveJump = motion === 'jump';
            const dancing = pair?.kind === 'dance';
            if (dancing !== dance) {
                if (dancing) avatar.act?.('Dance', { loop: true, keep: true });
                else avatar.rest?.();
                dance = dancing;
            }
            avatar.rod?.(frame.fishing ? { swing: frame.fishing.swing, pitch: frame.fishing.pitch } : null);
            avatar.update(dt, motion === 'run' || motion === 'walk', motion === 'run' ? 1.35 : 0.5, {
                gait: motion === 'run' ? 'run' : 'walk', airborne: motion === 'jump'
            });
            angler.frame(avatar, frame.fishing, time);
            const kind = pair?.kind || (motion === 'sit' && frame.bench && local?.motion === 'sit' && local.bench ? 'hands' : null);
            if (kind === 'hands' || kind === 'hug') posePairCharacter(avatar, local, kind, pair && { ...pair, leader: !pair.leader });
            projected.set(x, y + 2.05, z).project(camera);
            if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) return;
            name.hidden = false;
            name.style.left = (50 + 50 * projected.x) + '%';
            name.style.top = (50 - 50 * projected.y) + '%';
        },
        dispose() {
            alive = false;
            name.remove();
            angler.dispose();
            if (avatar) { scene.remove(avatar.group); avatar.dispose(); }
        }
    };
}
