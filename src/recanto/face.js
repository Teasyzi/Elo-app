// Recanto do Elo: rosto desenhado dos personagens glTF (olhos com brilho, sobrancelhas, boca e bochechas).
//
// Os modelos do Ultimate Modular têm só dois retângulos pretos como olhos (e nenhuma boca): o boneco
// parecia "sem rosto". Aqui os olhos originais são escondidos e o rosto é pintado num canvas, colado
// na pele da cabeça como um adesivo: os triângulos da frente do rosto são copiados (na pose de repouso,
// já com a escala do personagem), afastados meio milímetro e presos ao osso da cabeça, então o adesivo
// segue a pele sem esticar. A posição de tudo é medida pelos olhos originais de cada cabeça.
//
// Expressões: aberto (do avatar), piscando (a cada 2–6 s) e feliz (colheita, aceno), por troca de textura.

import * as THREE from 'three';

const SIZE = 512;
// Quadrado do adesivo, em "larguras dos olhos" (W) a partir do centro dos olhos: 1,6 W de lado.
const SPAN = 1.6, TOP = 0.52;
const PX = SIZE / SPAN; // pixels por W

// Olhos: 'Eye' (homens) e 'Brown' (mulheres); malhas pequenas na frente da cabeça.
const isEyes = m => /^(Eye|Brown)$/i.test(m.material?.name || '') && m.geometry.attributes.position.count <= 130;
// Sobrancelhas soltas (as que vêm junto do cabelo ou do chapéu ficam como estão).
const isBrows = m => /^(Eyebrows|Hair)/i.test(m.material?.name || '') && m.geometry.attributes.position.count <= 80;

const restPoint = (mesh, i, out) => {
    out.fromBufferAttribute(mesh.geometry.attributes.position, i);
    mesh.applyBoneTransform(i, out);
    return out.applyMatrix4(mesh.matrixWorld);
};
const luma = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

// ---------- Desenho ----------
const drawFace = (layout, look, mode) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext('2d');
    g.lineCap = g.lineJoin = 'round';
    const X = u => SIZE / 2 + u * PX;
    const Y = v => TOP * PX - v * PX;
    const female = look.body === 'f';
    const skin = new THREE.Color(look.skin || '#edb98a');
    const dark = luma(skin) < 0.11;
    const hair = new THREE.Color(look.hairColor || '#4a312c').multiplyScalar(0.7);
    const eyeColor = new THREE.Color(look.eyeColor || '#59402f');
    const ink = '#22160f';
    const lips = luma(skin) < 0.2 ? skin.clone().lerp(new THREE.Color('#e0a0a0'), 0.45) : skin.clone().multiplyScalar(0.5).lerp(new THREE.Color('#8f2f3a'), 0.45);
    const eyes = mode === 'blink' ? 'closed' : mode === 'happy' ? 'happy' : (look.eyes || 'default');
    const mouth = mode === 'happy' ? 'open' : (look.mouth || 'smile');
    const rx = (female ? 0.092 : 0.086) * PX, ry = (female ? 0.122 : 0.116) * PX;

    // Bochechas com intensidade escolhida pela pessoa.
    if (look.blush !== 'none') {
        const alpha = look.blush === 'strong' ? 0.42 : 0.24;
        for (const side of [-1, 1]) {
            const cx = X(side * (Math.abs(layout.eyeU[side < 0 ? 0 : 1]) + 0.07)), cy = Y(-0.44), r = 0.13 * PX;
            const grad = g.createRadialGradient(cx, cy, 0, cx, cy, r);
            grad.addColorStop(0, dark ? `rgba(200,80,90,${alpha * 0.8})` : `rgba(255,110,120,${alpha})`);
            grad.addColorStop(1, 'rgba(255,110,120,0)');
            g.fillStyle = grad;
            g.beginPath(); g.ellipse(cx, cy, r, r * 0.72, 0, 0, Math.PI * 2); g.fill();
        }
    }

    // Sardas suaves, desenhadas num padrão fixo para não mudarem a cada animação.
    if (look.freckles && look.freckles !== 'none') {
        const dots = [[-.2,-.38],[-.14,-.34],[-.08,-.39],[-.15,-.43],[.08,-.39],[.15,-.34],[.2,-.38],[.15,-.43]];
        g.fillStyle = dark ? 'rgba(242,177,125,.68)' : 'rgba(118,62,39,.58)';
        dots.forEach(([u, v], i) => {
            if (look.freckles === 'few' && i % 2) return;
            g.beginPath(); g.arc(X(u), Y(v), (i % 3 === 0 ? 0.009 : 0.007) * PX, 0, Math.PI * 2); g.fill();
        });
    }

    // Sobrancelhas (só quando as da malha foram escondidas): arco suave, mais fino nas mulheres.
    if (layout.brows) {
        g.strokeStyle = `#${hair.getHexString()}`;
        const browWidth = look.browStyle === 'soft' ? 0.026 : look.browStyle === 'defined' ? 0.052 : female ? 0.032 : 0.044;
        g.lineWidth = browWidth * PX;
        layout.eyeU.forEach((u, i) => {
            const s = i === 0 ? -1 : 1; // -1: olho da esquerda (de quem olha)
            const x = X(u), y = Y(0.17), w = 0.105 * PX;
            g.beginPath();
            g.moveTo(x - s * w * 0.95, y + 0.012 * PX);
            g.quadraticCurveTo(x + s * w * 0.1, y - (female ? 0.04 : 0.025) * PX, x + s * w, y + 0.018 * PX);
            g.stroke();
        });
    }

    // Olhos.
    const eye = (u, i, kind) => {
        const x = X(u), y = Y(-0.02), s = i === 0 ? -1 : 1;
        g.strokeStyle = g.fillStyle = ink;
        if (kind === 'closed') {
            g.lineWidth = 0.026 * PX;
            g.beginPath(); g.moveTo(x - rx * 1.1, y); g.quadraticCurveTo(x, y + ry * 0.55, x + rx * 1.1, y); g.stroke();
            if (female) { g.beginPath(); g.moveTo(x + s * rx * 1.05, y + 0.004 * PX); g.lineTo(x + s * rx * 1.5, y - 0.03 * PX); g.stroke(); }
            return;
        }
        if (kind === 'happy') {
            g.lineWidth = 0.03 * PX;
            g.beginPath(); g.moveTo(x - rx * 1.1, y + ry * 0.25); g.quadraticCurveTo(x, y - ry * 0.75, x + rx * 1.1, y + ry * 0.25); g.stroke();
            return;
        }
        if (kind === 'hearts') {
            const r = rx * 1.15;
            g.fillStyle = '#e11d74';
            g.beginPath(); g.moveTo(x, y + r * 0.95);
            g.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.65, y - r * 1.35, x, y - r * 0.45);
            g.bezierCurveTo(x + r * 0.65, y - r * 1.35, x + r * 1.7, y - r * 0.2, x, y + r * 0.95);
            g.fill();
            return;
        }
        const big = kind === 'surprised' ? 1.18 : 1;
        const h = (kind === 'squint' ? 0.5 : 1) * ry * big, w = rx * big;
        if (dark || kind === 'surprised') {
            g.fillStyle = '#efe7dc';
            g.beginPath(); g.ellipse(x, y, w + 0.014 * PX, h + 0.013 * PX, 0, 0, Math.PI * 2); g.fill();
        }
        // Íris escura com um leve degradê e dois brilhos.
        const grad = g.createLinearGradient(0, y - h, 0, y + h);
        grad.addColorStop(0, `#${eyeColor.clone().multiplyScalar(0.48).getHexString()}`);
        grad.addColorStop(0.62, `#${eyeColor.getHexString()}`);
        grad.addColorStop(1, `#${eyeColor.clone().multiplyScalar(0.68).getHexString()}`);
        g.fillStyle = grad;
        g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.95)';
        g.beginPath(); g.ellipse(x + w * 0.32, y - h * 0.38, w * 0.34, w * 0.34 * (kind === 'squint' ? 0.6 : 1), 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,.7)';
        g.beginPath(); g.arc(x - w * 0.32, y + h * 0.42, w * 0.15, 0, Math.PI * 2); g.fill();
        if (female) {
            // Cílios: linha de cima mais grossa com uma pontinha para fora.
            g.strokeStyle = ink; g.lineWidth = 0.022 * PX;
            g.beginPath(); g.ellipse(x, y, w * 1.02, h * 1.02, 0, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
            g.beginPath(); g.moveTo(x + s * w * 0.92, y - h * 0.45); g.lineTo(x + s * w * 1.45, y - h * 0.85); g.stroke();
        }
    };
    layout.eyeU.forEach((u, i) => eye(u, i, eyes === 'wink' && i === 1 ? 'happy' : eyes === 'wink' ? 'default' : eyes));
    if (look.glasses === 'eyepatch') {
        g.fillStyle = '#111827';
        g.beginPath(); g.ellipse(X(layout.eyeU[1]), Y(-0.02), rx * 1.9, ry * 1.5, 0, 0, Math.PI * 2); g.fill();
    } else if (look.glasses === 'glasses' || look.glasses === 'sunglasses') {
        const sunglass = look.glasses === 'sunglasses';
        const frame = look.glassesColor || '#1f2937';
        g.lineWidth = 0.018 * PX;
        g.strokeStyle = frame;
        layout.eyeU.forEach(u => {
            const x = X(u), y = Y(-0.02), w = rx * 1.72, h = ry * 1.38;
            if (sunglass) {
                g.fillStyle = 'rgba(20,26,36,.88)';
                g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill();
                g.fillStyle = 'rgba(255,255,255,.22)';
                g.beginPath(); g.ellipse(x - w * 0.3, y - h * 0.42, w * 0.3, h * 0.12, -0.3, 0, Math.PI * 2); g.fill();
            }
            g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.stroke();
        });
        const left = X(layout.eyeU[0]), right = X(layout.eyeU[1]), y = Y(-0.02);
        g.beginPath(); g.moveTo(left + rx * 1.72, y); g.quadraticCurveTo((left + right) / 2, y - 0.025 * PX, right - rx * 1.72, y); g.stroke();
    }

    // Sombra quase imperceptível do nariz: dá volume ao rosto sem competir com os olhos.
    const noseX = X(0), noseY = Y(-0.31);
    g.strokeStyle = dark ? 'rgba(255,225,205,.28)' : 'rgba(109,62,48,.20)';
    g.lineWidth = 0.014 * PX;
    g.beginPath();
    g.moveTo(noseX - 0.018 * PX, noseY - 0.035 * PX);
    g.quadraticCurveTo(noseX - 0.015 * PX, noseY + 0.035 * PX, noseX + 0.032 * PX, noseY + 0.04 * PX);
    g.stroke();

    // Boca.
    const mx = X(layout.mouthU), my = Y(layout.mouthV);
    g.strokeStyle = g.fillStyle = `#${lips.getHexString()}`;
    g.lineWidth = 0.034 * PX;
    if (mouth === 'open' || mouth === 'tongue') {
        const w = 0.13 * PX, h = 0.1 * PX;
        g.fillStyle = '#5b1a22';
        g.beginPath(); g.moveTo(mx - w, my - h * 0.2); g.quadraticCurveTo(mx, my - h * 0.35, mx + w, my - h * 0.2);
        g.quadraticCurveTo(mx + w * 0.8, my + h, mx, my + h); g.quadraticCurveTo(mx - w * 0.8, my + h, mx - w, my - h * 0.2); g.fill();
        g.fillStyle = mouth === 'tongue' ? '#f0738a' : '#d9607a';
        g.beginPath(); g.ellipse(mx, my + h * 0.68, w * 0.45, h * 0.3, 0, 0, Math.PI * 2); g.fill();
    } else if (mouth === 'serious') {
        g.beginPath(); g.moveTo(mx - 0.07 * PX, my); g.lineTo(mx + 0.07 * PX, my); g.stroke();
    } else {
        g.beginPath(); g.moveTo(mx - 0.12 * PX, my - 0.025 * PX); g.quadraticCurveTo(mx, my + 0.08 * PX, mx + 0.12 * PX, my - 0.025 * PX); g.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
};

// Tira de uma malha as peças pequenas (até 100 vértices) cujo centro, na pose de repouso, cai na região
// das sobrancelhas (`isBrow(ponto)`). Devolve a geometria nova (só desta malha) ou null se nada saiu.
const stripBrows = (mesh, isBrow) => {
    const geo = mesh.geometry, pos = geo.attributes.position, n = pos.count;
    const index = geo.index ? geo.index.array : Array.from({ length: n }, (_, i) => i);
    // Peças = grupos de triângulos ligados (vértices na mesma posição contam como o mesmo).
    const parent = new Int32Array(n).map((_, i) => i);
    const find = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
    const join = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
    const byPos = new Map();
    for (let i = 0; i < n; i++) {
        const k = `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
        if (byPos.has(k)) join(i, byPos.get(k)); else byPos.set(k, i);
    }
    for (let t = 0; t < index.length; t += 3) { join(index[t], index[t + 1]); join(index[t], index[t + 2]); }
    const groups = new Map();
    for (let i = 0; i < n; i++) { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); }
    const drop = new Set();
    const p = new THREE.Vector3(), c = new THREE.Vector3();
    groups.forEach((list, root) => {
        if (list.length > 100) return;
        c.set(0, 0, 0);
        list.forEach(i => c.add(restPoint(mesh, i, p)));
        if (isBrow(c.multiplyScalar(1 / list.length))) drop.add(root);
    });
    if (!drop.size) return null;
    const kept = [];
    for (let t = 0; t < index.length; t += 3) if (!drop.has(find(index[t]))) kept.push(index[t], index[t + 1], index[t + 2]);
    const own = geo.clone();
    own.setIndex(kept);
    mesh.geometry = own;
    return own;
};

// ---------- Adesivo ----------
// model: personagem já escalado (pose de repouso, sem animação aplicada); parts.head: raiz da cabeça.
// Devolve null quando a cabeça não tem olhos (capacetes).
export function addFace(model, head, look, bones, material) {
    if (!head) return null;
    model.updateMatrixWorld(true);
    const meshes = [];
    head.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
    const eyesMesh = meshes.find(isEyes);
    const headBone = bones.get('Head');
    const skins = meshes.filter(m => /^Skin$/i.test(m.material?.name || ''));
    if (!eyesMesh || !headBone || !skins.length) return null;

    // Medidas pelos olhos originais.
    const v = new THREE.Vector3();
    const pts = [];
    for (let i = 0; i < eyesMesh.geometry.attributes.position.count; i++) pts.push(restPoint(eyesMesh, i, v).clone());
    const box = new THREE.Box3().setFromPoints(pts);
    const W = box.max.x - box.min.x;
    const cx = (box.min.x + box.max.x) / 2;
    const eyeH = Math.min(box.max.y - box.min.y, 0.23 * W);
    const eyeY = box.min.y + eyeH / 2;
    const center = side => {
        const xs = pts.filter(p => (p.x - cx) * side > 0 && p.y <= box.min.y + eyeH).map(p => p.x);
        return xs.length ? ((Math.min(...xs) + Math.max(...xs)) / 2 - cx) / W : side * 0.35;
    };
    const layout = {
        eyeU: [center(-1), center(1)],
        mouthU: 0,
        mouthV: look.body === 'f' ? -0.68 : -0.72,
        brows: false
    };

    // Esconde os olhos originais e as sobrancelhas (o desenho põe as novas). Sobrancelhas que vêm na
    // mesma malha do cabelo ou do chapéu (chapéu de vaqueiro, rei, sci-fi, bruxa…) são tiradas pelas
    // peças pequenas soltas na altura da testa; a malha ganha uma cópia própria da geometria.
    eyesMesh.visible = false;
    const brows = meshes.filter(isBrows);
    brows.forEach(m => { m.visible = false; });
    const uOf = p => (p.x - cx) / W, vOf = p => (p.y - eyeY) / W;
    const ownGeometries = [];
    const stripped = meshes.filter(m => m !== eyesMesh && !brows.includes(m) && /^(Eyebrows|Hair)/i.test(m.material?.name || ''))
        .filter(m => {
            const g = stripBrows(m, p => {
                const u = Math.abs(uOf(p)), vv = vOf(p);
                return u > 0.06 && u < 0.75 && vv > 0.03 && vv < 0.42 && p.z > box.min.z - 0.12 * W;
            });
            if (g) ownGeometries.push(g);
            return !!g;
        });
    layout.brows = brows.length > 0 || stripped.length > 0 || eyesMesh.geometry.attributes.position.count > 60;

    // Triângulos da frente do rosto, em coordenadas do adesivo (u, v em W) e no espaço do osso da cabeça.
    const toBone = headBone.matrixWorld.clone().invert();
    const positions = [], uvs = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const inside = p => Math.abs(uOf(p)) < SPAN / 2 + 0.05 && vOf(p) < TOP + 0.05 && vOf(p) > TOP - SPAN - 0.05;
    const push = 0.0007; // afasta o adesivo da pele (metros, para a frente)
    for (const mesh of skins) {
        const index = mesh.geometry.index;
        const count = index ? index.count : mesh.geometry.attributes.position.count;
        for (let t = 0; t < count; t += 3) {
            const ia = index ? index.getX(t) : t, ib = index ? index.getX(t + 1) : t + 1, ic = index ? index.getX(t + 2) : t + 2;
            restPoint(mesh, ia, a); restPoint(mesh, ib, b); restPoint(mesh, ic, c);
            if (!inside(a) && !inside(b) && !inside(c)) continue;
            n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
            if (n.z < 0.2 || Math.min(a.z, b.z, c.z) < box.min.z - 0.4 * W) continue;
            for (const p of [a, b, c]) {
                uvs.push(uOf(p) / SPAN + 0.5, 1 - (TOP - vOf(p)) / SPAN);
                const q = p.clone(); q.z += push;
                q.applyMatrix4(toBone);
                positions.push(q.x, q.y, q.z);
            }
        }
    }
    if (!positions.length) { eyesMesh.visible = true; brows.forEach(m => { m.visible = true; }); return null; }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.computeVertexNormals();

    const textures = new Map();
    const tex = mode => {
        if (!textures.has(mode)) textures.set(mode, drawFace(layout, look, mode));
        return textures.get(mode);
    };
    material.map = tex('open');
    material.transparent = true;
    material.depthWrite = false;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -4;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Face';
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    mesh.userData.character = true;
    headBone.add(mesh);

    // Piscar e expressões.
    const st = { blink: 1.5 + Math.random() * 3, blinkLeft: 0, mood: '', moodLeft: 0, shown: 'open' };
    const show = mode => { if (st.shown !== mode) { st.shown = mode; material.map = tex(mode); } };
    return {
        mesh,
        layout,
        express: (mode, seconds = 1.6) => { st.mood = mode; st.moodLeft = seconds; },
        update: dt => {
            if (st.moodLeft > 0) st.moodLeft -= dt;
            st.blink -= dt;
            if (st.blink <= 0) { st.blinkLeft = 0.13; st.blink = 2 + Math.random() * 4; }
            if (st.blinkLeft > 0) st.blinkLeft -= dt;
            show(st.moodLeft > 0 && st.mood ? st.mood : st.blinkLeft > 0 ? 'blink' : 'open');
        },
        dispose: () => { headBone.remove(mesh); geometry.dispose(); ownGeometries.forEach(g => g.dispose()); textures.forEach(t => t.dispose()); }
    };
}
