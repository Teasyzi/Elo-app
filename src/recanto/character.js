// Recanto do Elo: personagem PROVISÓRIO feito de formas simples (Fase 0).
// Será trocado pelos modelos glTF (Quaternius + peças próprias) sem mudar a interface:
// buildCharacter(look) → { group, update(dt, moving), setMood(mood), swing(), dispose() }.

import * as THREE from 'three';

const mat = color => new THREE.MeshLambertMaterial({ color });

// Rosto desenhado num canvas e aplicado na frente da cabeça.
const drawFace = (look, mood) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    // Em pele escura, os traços (boca, olhos fechados) ficam claros para continuarem visíveis.
    const c = new THREE.Color(look.skin);
    const ink = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) < 0.18 ? '#f1f5f9' : '#1e1b2e';
    g.lineCap = 'round';
    g.strokeStyle = g.fillStyle = ink;
    g.lineWidth = 6;
    const eyes = mood === 'blink' ? 'closed' : mood === 'happy' ? 'happy' : look.eyes;
    const eye = (x, y) => {
        if (eyes === 'closed') { g.beginPath(); g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.stroke(); return; }
        if (eyes === 'happy') { g.beginPath(); g.arc(x, y + 5, 10, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); return; }
        if (eyes === 'squint') { g.beginPath(); g.moveTo(x - 9, y + 2); g.lineTo(x + 9, y - 2); g.stroke(); return; }
        if (eyes === 'hearts') {
            g.fillStyle = '#ec4899';
            g.beginPath(); g.moveTo(x, y + 9); g.bezierCurveTo(x - 16, y - 2, x - 6, y - 13, x, y - 4); g.bezierCurveTo(x + 6, y - 13, x + 16, y - 2, x, y + 9); g.fill();
            g.fillStyle = ink; return;
        }
        const r = eyes === 'surprised' ? 9 : 7;
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, r + 3.5, r + 4.5, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1e1b2e'; g.beginPath(); g.arc(x, y + 1, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 2.5, y - 1.5, 2.4, 0, Math.PI * 2); g.fill(); g.fillStyle = ink;
    };
    eye(42, 58);
    if (eyes === 'wink' && mood !== 'happy') { g.beginPath(); g.arc(86, 63, 10, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } else eye(86, 58);
    if (look.glasses === 'eyepatch') { g.fillStyle = '#111827'; g.beginPath(); g.ellipse(86, 58, 15, 13, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#1e1b2e'; }
    // Bochechas.
    g.fillStyle = 'rgba(244,114,182,.35)';
    g.beginPath(); g.ellipse(28, 80, 10, 6, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(100, 80, 10, 6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = ink;
    // Boca.
    const mouth = mood === 'happy' ? 'open' : look.mouth;
    if (mouth === 'open' || mouth === 'tongue') {
        g.fillStyle = '#7f1d1d'; g.beginPath(); g.arc(64, 84, 11, 0, Math.PI); g.fill();
        if (mouth === 'tongue') { g.fillStyle = '#f472b6'; g.beginPath(); g.arc(64, 92, 6, 0, Math.PI); g.fill(); }
    } else if (mouth === 'serious') {
        g.beginPath(); g.moveTo(56, 88); g.lineTo(72, 88); g.stroke();
    } else {
        g.beginPath(); g.arc(64, 80, 11, Math.PI * 0.18, Math.PI * 0.82); g.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
};

const addHair = (head, look, R) => {
    const hairMat = mat(look.hairColor);
    const parts = [];
    const cap = (thetaLength, scale = 1.07) => new THREE.Mesh(new THREE.SphereGeometry(R * scale, 20, 12, 0, Math.PI * 2, 0, thetaLength), hairMat);
    // Parte de trás (cobre a nuca sem tampar o rosto).
    const back = (thetaLength, scale = 1.06) => new THREE.Mesh(new THREE.SphereGeometry(R * scale, 16, 12, Math.PI * 1.05, Math.PI * 0.9, 0, thetaLength), hairMat);
    const style = look.hair;
    if (style === 'hijab' || style === 'turban') {
        const cloth = mat(look.topColor);
        if (style === 'hijab') {
            // Cobre tudo menos o rosto (phi = π/2 ± 0.65).
            const hood = new THREE.Mesh(new THREE.SphereGeometry(R * 1.13, 22, 14, Math.PI / 2 + 0.65, Math.PI * 2 - 1.3, 0, Math.PI * 0.95), cloth);
            const drape = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.95, R * 1.15, R * 0.8, 18, 1, true), cloth);
            drape.position.y = -R * 0.85;
            parts.push(hood, drape);
        } else {
            const wrap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), cloth);
            wrap.scale.y = 1.25;
            parts.push(wrap);
        }
    } else if (style === 'afro') {
        const fro = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 1.38, 1), hairMat);
        fro.position.set(0, R * 0.32, -R * 0.12);
        parts.push(fro);
    } else if (style === 'curly') {
        parts.push(cap(Math.PI * 0.4));
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2;
            const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 0.32, 0), hairMat);
            puff.position.set(Math.sin(a) * R * 0.8, R * 0.62 + (i % 2) * R * 0.12, Math.cos(a) * R * 0.8 - R * 0.1);
            parts.push(puff);
        }
    } else {
        parts.push(cap(Math.PI * 0.36));
        if (style === 'long' || style === 'bob') {
            const len = style === 'long' ? Math.PI * 0.82 : Math.PI * 0.62;
            parts.push(back(len, 1.09));
            const sideL = new THREE.Mesh(new THREE.CapsuleGeometry(R * 0.2, style === 'long' ? R * 1.1 : R * 0.5, 4, 8), hairMat);
            const sideR = sideL.clone();
            sideL.position.set(-R * 0.86, style === 'long' ? -R * 0.45 : -R * 0.1, -R * 0.15);
            sideR.position.set(R * 0.86, sideL.position.y, -R * 0.15);
            parts.push(sideL, sideR);
        } else {
            parts.push(back(Math.PI * 0.6));
        }
        if (style === 'bun') {
            const bun = new THREE.Mesh(new THREE.SphereGeometry(R * 0.42, 14, 10), hairMat);
            bun.position.set(0, R * 0.95, -R * 0.55);
            parts.push(bun);
        }
        if (style === 'dreads') {
            for (let i = 0; i < 10; i++) {
                const a = Math.PI * 0.55 + (i / 9) * Math.PI * 0.9;
                const lock = new THREE.Mesh(new THREE.CapsuleGeometry(R * 0.09, R * 1.1, 3, 6), hairMat);
                lock.position.set(Math.cos(a) * R * 0.95, -R * 0.25, -Math.sin(a) * R * 0.95);
                parts.push(lock);
            }
        }
        if (style === 'hat' || style === 'beanie') {
            const hatMat = mat(look.glassesColor === '#1f2937' ? '#7c3aed' : look.glassesColor);
            if (style === 'hat') {
                const crown = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.78, R * 0.92, R * 0.6, 20), hatMat);
                crown.position.y = R * 0.85;
                const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.5, R * 1.5, R * 0.08, 24), hatMat);
                brim.position.y = R * 0.6;
                parts.push(crown, brim);
            } else {
                const beanie = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), hatMat);
                const pom = new THREE.Mesh(new THREE.IcosahedronGeometry(R * 0.22, 0), mat('#f8fafc'));
                pom.position.y = R * 1.15;
                parts.push(beanie, pom);
            }
        }
    }
    parts.forEach(p => head.add(p));
};

const addFaceExtras = (head, look, R) => {
    if (look.facialHair !== 'none') {
        const beardMat = mat(look.facialHairColor || look.hairColor);
        if (look.facialHair === 'moustache') {
            const m = new THREE.Mesh(new THREE.CapsuleGeometry(R * 0.07, R * 0.36, 3, 8), beardMat);
            m.rotation.z = Math.PI / 2;
            m.position.set(0, -R * 0.08, R * 0.99);
            head.add(m);
        } else {
            const size = look.facialHair === 'beardLight' ? 0.55 : 0.75;
            const beard = new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 18, 10, Math.PI * 0.2, Math.PI * 0.6, Math.PI * (1 - size * 0.5), Math.PI * size * 0.45), beardMat);
            head.add(beard);
        }
    }
    if (look.glasses === 'glasses' || look.glasses === 'sunglasses') {
        // Os olhos ficam em x = ±0,21 R e y ≈ 0,05 R (ver o mapeamento do rosto).
        const frame = mat(look.glassesColor);
        const group = new THREE.Group();
        [-1, 1].forEach(side => {
            const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.17, R * 0.035, 6, 16), frame);
            ring.position.set(side * R * 0.22, 0, -Math.abs(side) * R * 0.03);
            group.add(ring);
            if (look.glasses === 'sunglasses') {
                const lens = new THREE.Mesh(new THREE.CircleGeometry(R * 0.16, 16), mat('#0f172a'));
                lens.position.set(side * R * 0.22, 0, -R * 0.028);
                group.add(lens);
            }
        });
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(R * 0.1, R * 0.04, R * 0.04), frame);
        group.add(bridge);
        group.position.set(0, R * 0.06, R * 1.02);
        head.add(group);
    }
};

export function buildCharacter(look) {
    const group = new THREE.Group();
    const female = look.body === 'f';
    const skin = mat(look.skin);
    const topMat = mat(look.topColor);
    const pantsMat = mat(look.pantsColor);
    const shoeMat = mat('#3f2a1e');
    const R = 0.3; // raio da cabeça

    // Pernas (pivô no quadril).
    const legs = [-1, 1].map(side => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.1, 0.42, 0);
        const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 4, 8), pantsMat);
        leg.position.y = -0.19;
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.2), shoeMat);
        shoe.position.set(0, -0.38, 0.03);
        pivot.add(leg, shoe);
        group.add(pivot);
        return pivot;
    });

    // Tronco.
    const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(female ? 0.16 : 0.19, female ? 0.2 : 0.17, 0.38, 14),
        look.top === 'overall' ? pantsMat : topMat
    );
    torso.position.y = 0.6;
    group.add(torso);
    if (look.top === 'overall') {
        const shirt = new THREE.Mesh(new THREE.CylinderGeometry(female ? 0.165 : 0.195, female ? 0.165 : 0.195, 0.14, 14), topMat);
        shirt.position.y = 0.73;
        group.add(shirt);
    }
    if (look.top === 'blazer') {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.02), mat('#f8fafc'));
        lapel.position.set(0, 0.62, female ? 0.17 : 0.185);
        group.add(lapel);
    }
    if (look.top === 'hoodie') {
        const hood = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.06, 8, 16), topMat);
        hood.rotation.x = Math.PI / 2;
        hood.position.y = 0.8;
        hood.position.z = -0.03;
        group.add(hood);
    }
    if (look.top === 'dress') {
        const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.27, 0.2, 16), topMat);
        skirt.position.y = 0.38;
        group.add(skirt);
    }

    // Braços (pivô no ombro). Mangas na cor da roupa.
    const arms = [-1, 1].map(side => {
        const pivot = new THREE.Group();
        pivot.position.set(side * (female ? 0.21 : 0.24), 0.75, 0);
        const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.12, 4, 8), topMat);
        sleeve.position.y = -0.08;
        const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.12, 4, 8), skin);
        hand.position.y = -0.24;
        pivot.add(sleeve, hand);
        group.add(pivot);
        return pivot;
    });

    // Cabeça.
    const head = new THREE.Group();
    head.position.y = 0.8 + R * 0.95;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 18), skin);
    head.add(skull);
    const faceGeo = new THREE.SphereGeometry(R * 1.01, 24, 16, Math.PI / 2 - 0.62, 1.24, Math.PI / 2 - 0.5, 1.0);
    let faceTexture = drawFace(look, 'normal');
    const faceMat = new THREE.MeshLambertMaterial({ map: faceTexture, transparent: true, alphaTest: 0.05 });
    // phi = π/2 aponta para +z (frente); o u da textura cresce da esquerda para a direita de quem olha.
    const face = new THREE.Mesh(faceGeo, faceMat);
    head.add(face);
    addHair(head, look, R);
    addFaceExtras(head, look, R);
    group.add(head);

    group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.character = true; } });

    let phase = 0;
    let moodTimer = 0;
    let blinkTimer = 2 + Math.random() * 2;
    let swingTimer = 0;
    let currentMood = 'normal';
    const setMood = (mood, seconds = 1.2) => {
        if (mood !== currentMood) {
            faceTexture.dispose();
            faceTexture = drawFace(look, mood);
            faceMat.map = faceTexture;
            faceMat.needsUpdate = true;
            currentMood = mood;
        }
        moodTimer = mood === 'normal' ? 0 : seconds;
    };

    const update = (dt, moving) => {
        phase += dt * (moving ? 11 : 2);
        const walk = moving ? Math.sin(phase) * 0.7 : 0;
        legs[0].rotation.x = walk;
        legs[1].rotation.x = -walk;
        arms[0].rotation.x = -walk * 0.8;
        arms[1].rotation.x = walk * 0.8;
        if (swingTimer > 0) {
            swingTimer = Math.max(0, swingTimer - dt);
            arms[1].rotation.x = -Math.sin((1 - swingTimer / 0.35) * Math.PI) * 1.6;
        }
        head.position.y = 0.8 + R * 0.95 + (moving ? Math.abs(Math.sin(phase)) * 0.03 : Math.sin(phase) * 0.008);
        if (moodTimer > 0) {
            moodTimer -= dt;
            if (moodTimer <= 0) setMood('normal');
        } else {
            blinkTimer -= dt;
            if (blinkTimer <= 0) { setMood('blink', 0.13); blinkTimer = 2.5 + Math.random() * 3; }
        }
    };

    const swing = () => { swingTimer = 0.35; };

    const dispose = () => {
        faceTexture.dispose();
        group.traverse(o => {
            if (o.isMesh) { o.geometry.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose()); }
        });
    };

    return { group, update, setMood, swing, dispose };
}
