// Recanto do Elo · a pesca do par, vista por quem está perto: a vara envergando, a linha ficando vermelha, a sombra do peixe
// na luta, os saltos e o peixe na mão. O que chega pela sala ao vivo está em shared/recanto-live.js (liveFishing).

import * as THREE from 'three';
import { RECANTO_CATCH } from '../../shared/recanto-fishing.js';
import { createFishingLine, createRodBend } from './fishing-line.js';
import { shadowLength } from './fishing-shoal.js';
import { SURFACE, clearWater, createWaterMarks, fishShadow, fishThing, sizeShadow } from './fishing-water.js';
import { snowLevel } from './painted.js';
import { thing } from './things.js';

const clamp = k => Math.min(1, Math.max(0, k));

export function createPartnerFishing(scene, camera) {
    const group = new THREE.Group();
    scene.add(group);
    const float = thing('FishFloat', { group, seeThrough: true, scale: 1.25 });
    const line = createFishingLine(group), bender = createRodBend(), marks = createWaterMarks(group, null, { rings: 6, drops: 14 }), shadow = fishShadow(group);
    const tip = new THREE.Vector3(), bob = new THREE.Vector3(), end = new THREE.Vector3(), hand = new THREE.Vector3();
    let model = null, shown = '', bend = 0, drip = 0, wet = false, holder = null;
    group.visible = false;

    const put = (id, cm) => { // o peixe fora d'água: saltando, voando até a mão ou na mão
        const key = id ? `${id} ${cm}` : '';
        if (key === shown) return;
        shown = key;
        if (model) group.remove(model);
        const spec = RECANTO_CATCH.find(fish => fish.id === id);
        model = spec ? fishThing(spec.model, cm, group) : null;
    };
    const freeHands = () => { holder?.carry?.(null); holder = null; };
    const hide = () => { group.visible = false; put(''); wet = false; };
    // O peixe já chegou na mão: a linha sumiu e ele ainda aparece.
    const holding = fishing => !!fishing?.got && !fishing.shown;
    return {
        hide,
        // Antes da animação do personagem: de vara na mão ou segurando o peixe.
        pose(character, fishing) {
            const held = holding(fishing);
            character.rod?.(fishing && !held ? { swing: fishing.swing, pitch: fishing.pitch, level: fishing.rod || 0 } : null);
            if (held && holder !== character) { freeHands(); character.carry?.({ empty: true }); holder = character; }
            if (!held && holder) freeHands();
        },
        frame(character, fishing, time, dt) {
            if (!fishing) { if (group.visible) hide(); return; }
            group.visible = true;
            marks.update(dt);
            const { prey, got, cm = 0, pull = 0 } = fishing, yaw = character.group.rotation.y, leaping = prey?.at[1] > SURFACE + 0.12;
            bob.fromArray(fishing.bob);
            put(got || (leaping ? prey.id : ''), got ? cm : prey?.cm);
            if (model) {
                if (holding(fishing) && character.hands?.(hand)) { model.position.set(hand.x + Math.sin(yaw) * 0.11, hand.y + 0.04, hand.z + Math.cos(yaw) * 0.11); model.rotation.set(0, yaw + model.userData.face, 0); }
                else if (got) { model.position.copy(bob); model.rotation.set(Math.sin(time * 28) * 0.4, yaw + Math.PI / 2, 0); }
                else { model.position.fromArray(prey.at); model.rotation.set(0, prey.yaw + Math.PI / 2, 0); }
            }
            shadow.visible = !!prey && !leaping;
            if (shadow.visible) {
                shadow.position.x = prey.at[0]; shadow.position.z = prey.at[2]; shadow.rotation.y = prey.yaw + Math.sin(time * 13) * 0.13;
                sizeShadow(shadow, shadowLength(prey.cm)); shadow.material.opacity = snowLevel.value > 0.5 ? 0.6 : 0.95;
            }
            // A boia tocou na água, ou o peixe está brigando nela.
            const inWater = fishing.shown && !got && bob.y < 0.1;
            if (inWater && !wet) marks.splash(bob, true);
            wet = inWater;
            if (prey && (drip -= dt) < 0) { drip = 0.09; marks.mark(bob.x + (Math.random() - 0.5) * 0.3, bob.z + (Math.random() - 0.5) * 0.3, { ring: Math.random() < 0.25, size: 0.18, life: 0.5, grow: 1.9 }); }
            float.visible = fishing.shown && !got;
            float.position.copy(bob); float.rotation.set(prey ? 0.5 : Math.sin(time * 1.9) * 0.08, 0, Math.cos(time * 1.6) * 0.1);
            // Aparelho antigo não manda a força: a vara enverga só um pouco.
            bend += ((fishing.shown ? 0.1 + 0.72 * Math.min(pull, 1.1) : 0) - bend) * (1 - Math.exp(-dt * 12));
            const hasTip = bender.bend(character.rodProp, bob, bend, tip) || character.rodTip?.(tip);
            line.visible = fishing.shown && !!hasTip;
            if (line.visible) {
                end.copy(bob); if (float.visible) end.y += 0.2;
                line.draw(tip, end, prey ? 0.3 * (1 - clamp(pull * 2.4)) : 0.3, camera.position); line.tint(pull, snowLevel.value > 0.5);
            }
        },
        dispose() { freeHands(); bender.dispose(); line.dispose(); clearWater(group); }
    };
}
