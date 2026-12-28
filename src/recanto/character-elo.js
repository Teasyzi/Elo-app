// Recanto do Elo: boneco próprio do jogo (proporção de anime, modelado por código; scripts/recanto-characters.mjs).
//
// O personagem é montado com até quatro arquivos: cabeça com o cabelo, roupa, barba e óculos. As peças viram
// uma malha só, pintada com as cores do avatar, com três desenhos por quadro: corpo, rosto e contorno (que some
// de longe). Óculos somam dois: armação e lente, com material próprio e sem contorno. O esqueleto e as animações vêm de elo/<m|f>-anims.glb, já na proporção deste boneco.

import * as THREE from 'three';
import { createEloFace } from './face-elo.js';
import { ELO_BEARDS, ELO_GLASSES, ELO_HEADS, ELO_HEADS_BY_BODY, ELO_OUTFITS } from './elo-catalog.js';
import { RECANTO_SKINS } from '../../shared/recanto-skins.js';

const OUTLINE = 0.0042;       // espessura do contorno (m)
const OUTLINE_UNTIL = 13;     // distância da câmera em que o contorno some (m)
const THIGH = 0.072;          // do osso da coxa até a parte de baixo dela (m)
// Ponto da pegada dos objetos a partir do punho direito (m, eixos da T-pose) e tamanho dos objetos na mão.
export const ELO_GRIP = [-0.065, -0.004, 0.004];
export const ELO_PROP_SCALE = 0.82;

// ---------- Peças ----------
const pieces = new Map(); // arquivo → { tones, parts: [{ name, position, normal, ... }] }
const readPiece = (file, loadGltf) => {
    if (!pieces.has(file)) {
        const promise = loadGltf(`elo/${file}`).then(gltf => {
            const parts = [];
            const { tones, base = '', hides = [], painted = false } = gltf.scene.userData;
            let print = null;
            gltf.scene.updateMatrixWorld(true);
            gltf.scene.traverse(o => {
                if (!o.isMesh) return;
                const g = o.geometry, n = g.attributes.position.count, v = new THREE.Vector3();
                // As posições vêm compactadas (o nó guarda a escala): volta para metros.
                const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), skinIndex = new Uint8Array(n * 4), skinWeight = new Float32Array(n * 4);
                const { normal: nor, skinIndex: si, skinWeight: sw } = g.attributes;
                for (let i = 0; i < n; i++) {
                    v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(position, i * 3);
                    v.fromBufferAttribute(nor, i).normalize().toArray(normal, i * 3);
                    for (let q = 0; q < 4; q++) { skinIndex[i * 4 + q] = si.getComponent(i, q); skinWeight[i * 4 + q] = sw.getComponent(i, q); }
                }
                const uv = g.attributes.uv ? Float32Array.from({ length: n * 2 }, (_, i) => g.attributes.uv.getComponent(i >> 1, i & 1)) : null;
                const tone = Uint8Array.from({ length: n }, (_, i) => g.attributes._tone.getX(i));
                // Roupa: [sombra de contato 0–1, costura −1–1 (0 = em cima dela), estampa: 1 tronco, −1 manga, 0 não pega].
                const c = g.attributes._cloth, cloth = c && Float32Array.from({ length: n * 3 }, (_, i) => { const v = c.getComponent(Math.floor(i / 3), i % 3); return i % 3 ? v / 127 - 1 : v / 255; });
                const paint = painted && Float32Array.from({ length: n * 3 }, (_, i) => g.attributes.color.getComponent(Math.floor(i / 3), i % 3)); // cor média de cada ponto, para o contorno
                if (o.material.map) print = o.material.map;
                parts.push({ name: o.name, position, normal, skinIndex, skinWeight, uv, tone, cloth, paint, index: Uint32Array.from(g.index.array) });
                g.dispose();
            });
            if (print) { print.wrapS = THREE.RepeatWrapping; print.anisotropy = 4; print.needsUpdate = true; }
            return { tones, base, hides, painted, parts, print };
        });
        promise.catch(() => pieces.delete(file));
        pieces.set(file, promise);
    }
    return pieces.get(file);
};

// Skin vestida numa parte do corpo ('' = a roupa do avatar). Morador da vila (npc) veste sempre a roupa dele.
const skinOf = (look, part) => { if (look.npc) return `npc-${look.npc}`; const skin = RECANTO_SKINS[look.wear?.[part]]; return skin?.body === (look.body === 'f' ? 'f' : 'm') ? `skin-${skin.file}` : ''; };

// Enfeites de cabeça por cima de cabelos mais altos: quanto a peça cresce para não afundar neles.
const HAIR_FIT = { spiky: 1.2, quiff: 1.22, side: 1.17, wavy: 1.16, ponytail: 1.08, pigtails: 1.08, braids: 1.08, short: 1.14, bob: 1.15, long: 1.16, bun: 1.08, curly: 1.2, afro: 1.38, dreads: 1.05, hijab: 1.04, turban: 1.22,
    fade: 1.03, fadeCurls: 1.12, flattop: 1.06, combed: 1.07, slick: 1.07, messy: 1.14, pixie: 1.09, afroShort: 1.06, middle: 1.13, mullet: 1.13, shag: 1.15, straight: 1.14, bangs: 1.15, longCurls: 1.17, samurai: 1.03, halfUp: 1.13, cornrows: 1.02, boxBraids: 1.04 };
const HEAD_CENTRE = [0, 1.308, 0.008]; // m, na proporção do jogo

// Lista do que montar: { piece, only(parte), scale }.
export const choosePieces = async (look, loadGltf, strict = false) => {
    const body = look.body === 'f' ? 'f' : 'm', read = file => readPiece(file, loadGltf);
    const top = ELO_OUTFITS[body].includes(look.top) ? look.top : 'tshirt', hair = ELO_HEADS.has(look.hair) ? look.hair : 'short';
    const headFile = name => `head-${name}${ELO_HEADS_BY_BODY.has(name) ? `-${body}` : ''}`;
    const jobs = [], add = (file, only, scale) => jobs.push(read(file).then(piece => ({ piece, only, scale })));

    // Corpo, pernas e pés: cada parte vem da skin vestida ou da roupa do avatar.
    const files = new Map();
    // Uma requisição por arquivo mesmo se as quatro partes forem da mesma skin.
    // Na fazenda, usar o avatar nas partes indisponíveis sem alterar o save.
    const wanted = [...new Set(['head', 'body', 'legs', 'feet'].map(part => skinOf(look, part)).filter(Boolean))];
    const available = new Map();
    await Promise.all(wanted.map(async file => {
        try { available.set(file, await read(file)); }
        catch (error) { if (strict) throw error; }
    }));
    for (const part of ['body', 'legs', 'feet']) {
        const skin = skinOf(look, part), file = available.has(skin) ? skin : `${body}-${top}`;
        files.set(file, [...(files.get(file) || []), part]);
    }
    files.forEach((parts, file) => add(file, name => parts.includes(name)));

    const gearFile = skinOf(look, 'head'), gear = available.get(gearFile), base = gear?.base || '', hides = gear?.hides || [];
    // Quem usa véu continua de véu com qualquer skin: a peça vai por cima dele.
    const veil = hair === 'hijab', under = gear && (hair === 'hat' || hair === 'beanie') ? (body === 'f' ? 'bob' : 'short') : hair;
    // Careca, calvo, nagô e cabelo raspado cabem embaixo de qualquer chapéu ou capuz, sem franja aparecendo.
    if (gear && base && !veil) add(['bald', 'buzz', 'balding', 'cornrows'].includes(under) ? headFile(under) : base === 'hat' ? `base-hat-${body}` : `base-${base}`);
    else add(headFile(under), gear && (name => name !== 'bow'));
    if (gear?.parts.some(p => p.name === 'over')) add(gearFile, name => name === 'over' || name === 'visor', base ? (veil ? 1.07 : 1) : HAIR_FIT[under] || 1);
    // Capuz fechado no queixo (skins do Blender): a barba cheia fica curta por dentro, senão atravessa a borda.
    const beard = gear?.painted && base === 'hood' && ['beard', 'beardLong'].includes(look.facialHair) ? 'beardLight' : look.facialHair;
    if (body === 'm' && ELO_BEARDS.has(beard) && !hides.includes('beard')) add(`beard-${beard}`);
    if (ELO_GLASSES.has(look.glasses) && !hides.includes('glasses')) add(`glasses-${look.glasses}`);
    return Promise.all(jobs);
};

const toneColor = (tone, look) => {
    if (tone.slot === 'stubble') return new THREE.Color(look.skin).lerp(new THREE.Color(look.hairColor), tone.base); // cabelo raspado: a pele aparece por baixo
    const c = new THREE.Color(tone.hex || (tone.slot === 'skin' ? look.skin : tone.slot === 'hair' ? look.hairColor : tone.slot === 'beard' ? (look.facialHairColor || look.hairColor)
        : tone.slot === 'glasses' ? look.glassesColor : tone.slot === 'pants' ? (look.pantsCustom ? look.pantsColor : tone.base) : tone.slot === 'shoes' ? (look.shoesColor || tone.base) : look.topColor));
    return tone.shift ? c.offsetHSL(0, 0, tone.shift) : c;
};

// Junta as peças numa geometria, um grupo por material: corpo, frente da cabeça (com o rosto pintado), armação, lente e vidro das skins.
const GROUP = { face: 1, frame: 2, lens: 3, visor: 4 };
const groupOf = part => GROUP[part.name] || 0;
const CLOTH_PARTS = new Set(['body', 'legs', 'over']), NOT_CLOTH = new Set(['skin', 'hair', 'beard', 'stubble', 'glasses']);
const assemble = (list, look) => {
    const prints = [...new Set(list.map(({ piece }) => piece.print).filter(Boolean))];
    const all = list.flatMap(({ piece, only, scale }) => piece.parts.filter(part => !only || only(part.name)).map(part => ({ part, scale, slot: prints.indexOf(piece.print), colors: piece.tones.map(t => ({ tone: t, color: toneColor(t, look) })) })));
    all.sort((a, b) => groupOf(a.part) - groupOf(b.part));
    const count = all.reduce((s, { part }) => s + part.tone.length, 0), total = all.reduce((s, { part }) => s + part.index.length, 0);
    const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3), uv = new Float32Array(count * 2);
    const skinIndex = new Uint8Array(count * 4), skinWeight = new Float32Array(count * 4), fx = new Float32Array(count * 3), cloth = new Int8Array(count * 4), index = new Uint16Array(total);
    let v0 = 0, i0 = 0;
    const ends = [0, 0, 0, 0, 0];
    const c = new THREE.Color();
    for (const { part, colors, scale, slot } of all) {
        position.set(scale && scale !== 1 ? part.position.map((v, i) => HEAD_CENTRE[i % 3] + (v - HEAD_CENTRE[i % 3]) * scale) : part.position, v0 * 3); normal.set(part.normal, v0 * 3); skinIndex.set(part.skinIndex, v0 * 4); skinWeight.set(part.skinWeight, v0 * 4);
        if (part.uv) uv.set(part.uv, v0 * 2);
        for (let i = 0; i < part.tone.length; i++) {
            const { tone, color: base } = colors[part.tone[i]], y = part.position[i * 3 + 1], hair = tone.slot === 'hair';
            c.copy(base);
            // Cabelo mais escuro na ponta; o brilho e o balanço (cabelo solto e saia) ficam no shader.
            if (hair) c.multiplyScalar(THREE.MathUtils.clamp(0.78 + (y - 1.05) * 0.75, 0.72, 1.12));
            c.toArray(color, (v0 + i) * 3);
            // Tecido: sombra, costura, estampa e tipo (meio = pano, cheio = pelúcia). uv.x: de qual arquivo vem a estampa.
            if (part.paint) { // pintada no Blender: a cor e o metal vêm da textura; aqui vai só qual delas
                // Pele: a textura traz só a sombra, e a cor do ponto é a do avatar.
                if (!tone.slot) color.set(part.paint.subarray(i * 3, i * 3 + 3), (v0 + i) * 3);
                cloth.set([127, slot * 16, 0, tone.slot ? -90 : -127], (v0 + i) * 4);
                if (tone.cover !== undefined) { fx[(v0 + i) * 3] = tone.cover; fx[(v0 + i) * 3 + 2] = tone.mirror; continue; } // vidro: quanto cobre e quanto espelha
                fx[(v0 + i) * 3 + 1] = tone.sway ? THREE.MathUtils.clamp((0.74 - y) * 2.8, 0, 1) : 0;
                fx[(v0 + i) * 3 + 2] = tone.fx === 'cosmos' ? 2 : 0;
                continue;
            }
            const [open, seam, print] = part.cloth ? part.cloth.subarray(i * 3, i * 3 + 3) : [1, 1, 0];
            cloth.set([open, seam, slot < 0 ? 0 : print, part.cloth && !tone.fx && !NOT_CLOTH.has(tone.slot) && CLOTH_PARTS.has(part.name) ? (tone.fur ? 1 : 0.5) : 0].map(v => Math.round(v * 127)), (v0 + i) * 4);
            if (slot >= 0 && part.cloth) uv[(v0 + i) * 2] = slot;
            fx[(v0 + i) * 3 + 2] = tone.fx === 'metal' ? 1 : tone.fx === 'glow' ? -1 : 0;
            if (tone.lens) { fx[(v0 + i) * 3] = THREE.MathUtils.lerp(...tone.lens, part.uv[i * 2 + 1]); continue; } // na lente: quanto ela cobre
            fx[(v0 + i) * 3] = hair ? 1 : 0;
            fx[(v0 + i) * 3 + 1] = hair ? THREE.MathUtils.clamp((1.12 - y) * 2.4, 0, 1) : tone.sway ? THREE.MathUtils.clamp((0.74 - y) * 2.8, 0, 1) : 0;
        }
        for (let i = 0; i < part.index.length; i++) index[i0 + i] = part.index[i] + v0;
        v0 += part.tone.length; i0 += part.index.length;
        ends.fill(i0, groupOf(part));
    }
    const g = new THREE.BufferGeometry(), set = (name, array, size) => g.setAttribute(name, new THREE.BufferAttribute(array, size));
    set('position', position, 3); set('normal', normal, 3); set('color', color, 3); set('uv', uv, 2); set('skinIndex', skinIndex, 4); set('skinWeight', skinWeight, 4); set('fx', fx, 3);
    g.setAttribute('cloth', new THREE.BufferAttribute(cloth, 4, true));
    g.userData.prints = prints;
    g.userData.cosmos = list.some(({ piece }) => piece.painted && piece.parts.some(p => p.tone.some(t => piece.tones[t].fx === 'cosmos')));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    ends.forEach((end, k) => { const start = k ? ends[k - 1] : 0; if (end > start) g.addGroup(start, end - start, k); });
    g.userData.outlined = ends[1]; // só corpo e rosto têm contorno
    return g;
};

// ---------- Materiais ----------
// Claridade do dia para o que não recebe a luz da cena (contorno, brilho do cabelo, luz de borda).
const daylight = { value: 1 };
export const setEloDaylight = value => { daylight.value = value; };

let ramp = null; // sombra de desenho: dois tons com passagem macia
const toonRamp = () => {
    if (ramp) return ramp;
    const n = 64, data = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) data.set([0, 1, 2].map(() => Math.round(THREE.MathUtils.lerp(0.7, 1, THREE.MathUtils.smoothstep(i / (n - 1), 0.4, 0.58)) * 255)).concat(255), i * 4);
    ramp = new THREE.DataTexture(data, n, 1);
    ramp.magFilter = ramp.minFilter = THREE.LinearFilter;
    ramp.needsUpdate = true;
    return ramp;
};

const SWAY_HEAD = 'attribute vec3 fx;\nuniform float eloTime;\nuniform float eloMotion;';
const SWAY = `
    float eloSway = fx.y * eloMotion;
    transformed.x += sin(eloTime * 5.0 + position.x * 8.0 + position.y * 5.0) * eloSway * 0.016;
    transformed.z += cos(eloTime * 3.8 + position.z * 7.0 + position.y * 6.0) * eloSway * 0.02;`;
// Estampas: o quadro embrulha o corpo (mesmas medidas de PRINT em scripts/characters/prints.mjs).
const pick = (count, slot, at) => Array.from({ length: count }, (_, i) => `${i < count - 1 ? `${slot} < ${i}.5 ? ` : ''}texture2D(eloPrint${i}, ${at})`).join(' : ');
const printCode = count => (!count ? '' : `
    if (abs(vCloth.z) > 0.04) {
        bool eloSleeve = vCloth.z < 0.0;
        float eloTurn = (eloSleeve ? atan(vFx.z - ELO_ARM, vFx.w) : atan(vFx.y, vFx.w + (vFx.z > 1.12 ? 0.0104 : 0.0))) / 6.2831853;
        float eloHigh = eloSleeve ? 0.8 + (abs(vFx.y) - 0.1) * 0.4 : (vFx.z - 0.08) * 0.51948;
        // A emenda da volta fica onde a conta não dá salto.
        float eloA = fract(eloTurn), eloB = fract(eloTurn + 0.5) - 0.5;
        vec2 eloAt = vec2(fwidth(eloA) < fwidth(eloB) + 0.0001 ? eloA : eloB, eloHigh);
        vec4 eloInk = ${pick(count, 'vPaint.x', 'eloAt')};
        diffuseColor.rgb = mix(diffuseColor.rgb, eloInk.rgb, clamp(eloInk.a / 0.6, 0.0, 1.0));
        eloMatter = mix(eloMatter, -1.0, smoothstep(0.68, 0.95, eloInk.a));
    }
    // Peça pintada no Blender: a textura já traz cor, sombra de contato e quinas.
    if (vCloth.w < -0.5) {
        vec4 eloCoat = ${pick(count, 'vCloth.y * 7.9375', 'vPaint')};
        diffuseColor.rgb = eloCoat.rgb * (vCloth.w > -0.85 ? diffuseColor.rgb : vec3(1.0));
        eloLit = smoothstep(0.46, 0.2, eloCoat.a);
        eloCoated = clamp((1.0 - eloCoat.a) * 2.0, 0.0, 1.0) * (1.0 - eloLit);
    }`);
const ARM_HEIGHT = '0.9972'; // altura do braço na pose de ligação (m)
// Céu estrelado das skins lendárias: nuvens de cor (as da textura) e estrelas que piscam, presas ao espaço e não ao
// corpo, que passa por elas como uma janela. eloTime anda sempre; nada aqui depende da luz do dia.
const COSMOS_HEAD = `
    uniform float eloTime;
    float eloCloud(vec3 p) { return eloNoise(p) * 0.55 + eloNoise(p * 2.1 + 7.3) * 0.28 + eloNoise(p * 4.3 + 1.7) * 0.17; }
    vec3 eloStars(vec2 p, float size, float many) {
        vec2 cell = floor(p), f = fract(p) - 0.5; float h = eloHash(vec3(cell, size)), k = eloHash(vec3(cell.yx, size + 3.0));
        vec2 at = f - (vec2(h, k) - 0.5) * 0.5; float soft = min(max(length(fwidth(p)), 0.001), 0.3), beat = 0.55 + 0.45 * sin(eloTime * (1.2 + h * 2.6) + k * 40.0);
        float big = step(0.82, fract(h * 17.0)), r = length(at), glow = smoothstep(clamp(soft * 1.1, size * (0.6 + big * 0.7), 0.24), 0.0, r);
        glow += big * beat * 0.75 * (smoothstep(soft + 0.016, 0.0, abs(at.x)) * smoothstep(0.24, 0.0, abs(at.y)) + smoothstep(soft + 0.016, 0.0, abs(at.y)) * smoothstep(0.24, 0.0, abs(at.x)));
        return mix(vec3(0.72, 0.86, 1.0), vec3(1.0, 0.86, 0.72), k) * glow * step(1.0 - many, fract(k * 31.0)) * mix(beat, 1.0, 0.35);
    }`;
const COSMOS = `
    if (vMatter > 1.5) {
        vec3 eloInk2 = diffuseColor.rgb; vec3 eloFace2 = normalize(normal);
        vec2 eloSkyAt = vViewPosition.xy * vec2(-1.0, -1.0) + eloFace2.xy * 0.05;
        vec3 eloDrift = vec3(eloSkyAt * 3.1, eloTime * 0.045);
        float eloC1 = eloCloud(eloDrift + vec3(0.0, eloTime * 0.02, 0.0)), eloC2 = eloCloud(eloDrift * 1.5 + vec3(9.0, 4.0, eloTime * 0.03)), eloC3 = eloCloud(eloDrift * 3.2 + eloC1 * 1.6);
        vec3 eloSpace = eloInk2 * 0.16 + vec3(0.006, 0.004, 0.022);
        eloSpace = mix(eloSpace, eloInk2 * 0.95, smoothstep(0.4, 0.78, eloC1));
        eloSpace += eloInk2.gbr * 0.5 * smoothstep(0.5, 0.82, eloC2);
        eloSpace += (eloInk2 * 0.6 + 0.32) * pow(smoothstep(0.5, 0.86, eloC3 * 0.6 + eloC1 * 0.45), 2.0);
        eloSpace *= 1.0 - 0.5 * smoothstep(0.52, 0.3, eloC3);
        eloSpace += eloStars(eloSkyAt * 15.0, 0.1, 0.55) + eloStars(eloSkyAt * 34.0 + 5.0, 0.13, 0.5) * 0.7 * smoothstep(0.34, 0.12, length(fwidth(eloSkyAt * 34.0)));
        float eloHem = pow(1.0 - clamp(dot(eloFace2, normalize(vViewPosition)), 0.0, 1.0), 2.2);
        outgoingLight = eloSpace * (0.82 + 0.3 * eloFace2.y) + (eloInk2 * 0.9 + 0.12) * eloHem * 0.9;
    }`;
const shade = (material, motion, prints = [], cosmos = false) => {
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, motion, { eloDaylight: daylight }, Object.fromEntries(prints.map((p, i) => [`eloPrint${i}`, { value: p }])));
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\n${SWAY_HEAD}\nattribute vec4 cloth;\nvarying vec4 vFx;\nvarying float vMatter;\nvarying vec4 vCloth;\nvarying vec2 vPaint;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFx = vec4(fx.x, position);\nvMatter = fx.z;\nvCloth = cloth;\nvPaint = uv;${SWAY}`);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                #define ELO_ARM ${ARM_HEIGHT}
                uniform float eloDaylight;
                ${prints.map((_, i) => `uniform sampler2D eloPrint${i};`).join('\n')}
                varying vec4 vFx; varying float vMatter; varying vec4 vCloth; varying vec2 vPaint;
                float eloHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
                float eloNoise(vec3 p) {
                    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
                    return mix(mix(mix(eloHash(i), eloHash(i + vec3(1, 0, 0)), f.x), mix(eloHash(i + vec3(0, 1, 0)), eloHash(i + vec3(1, 1, 0)), f.x), f.y),
                        mix(mix(eloHash(i + vec3(0, 0, 1)), eloHash(i + vec3(1, 0, 1)), f.x), mix(eloHash(i + vec3(0, 1, 1)), eloHash(i + vec3(1)), f.x), f.y), f.z);
                }${cosmos ? COSMOS_HEAD : ''}`)
            .replace('#include <color_fragment>', `#include <color_fragment>
                float eloMatter = vMatter > 1.5 ? 0.0 : vMatter, eloCoated = 0.0, eloLit = 0.0;
                ${printCode(prints.length)}
                if (vCloth.w > 0.25) {
                    vec3 eloP = vFx.yzw;
                    float eloNear = 1.0 - smoothstep(0.0012, 0.0045, length(fwidth(eloP))); // detalhe miúdo só de perto
                    float eloFur = step(0.75, vCloth.w);
                    // Pano: dobras largas e trama fina. Pelúcia: tufos curtos caindo.
                    float eloFold = eloNoise(eloP * vec3(16.0, 5.5, 16.0)) - 0.5;
                    float eloWeave = sin((eloP.x + eloP.z) * 1500.0) * sin(eloP.y * 1500.0);
                    float eloTuft = eloNoise(eloP * vec3(150.0, 46.0, 150.0)) * 0.65 + eloNoise(eloP * vec3(60.0, 22.0, 60.0)) * 0.35 - 0.5;
                    diffuseColor.rgb *= 1.0 + mix(eloFold * 0.2 + eloWeave * 0.05 * eloNear, eloTuft * 0.42, eloFur);
                    // Costura: sulco macio com o pesponto tracejado em cima.
                    float eloSeam = vCloth.y * 0.03, eloWide = max(0.0011, fwidth(eloSeam) * 0.7);
                    float eloDash = smoothstep(-0.25, 0.15, sin((eloP.x + eloP.y * 0.35 + eloP.z * 0.8) * 520.0));
                    diffuseColor.rgb *= 1.0 - (1.0 - eloFur) * (0.1 * smoothstep(0.006, 0.0, abs(eloSeam)) + 0.2 * smoothstep(eloWide * 1.8, eloWide * 0.6, abs(eloSeam)) * mix(0.55, eloDash, eloNear));
                }`)
            .replace('#include <opaque_fragment>', `
                float eloRim = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
                float eloShine = smoothstep(0.028, 0.0, abs(vFx.z - 1.433 - sin(atan(vFx.y, vFx.w) * 14.0) * 0.007)) * vFx.x;
                // Fios: riscos finos que descem do alto da cabeça.
                float eloAround = atan(vFx.y, vFx.w);
                float eloStrand = sin(eloAround * 38.0 + sin(vFx.z * 11.0) * 1.8) * 0.55 + sin(eloAround * 83.0 - vFx.z * 9.0) * 0.45;
                diffuseColor.rgb *= 1.0 + eloStrand * 0.1 * vFx.x;
                outgoingLight *= 1.0 + eloStrand * 0.1 * vFx.x;
                // Luz forte de perto (fogueira, lampião): tinge menos e não passa do ponto.
                vec3 eloLight = outgoingLight / max(diffuseColor.rgb, vec3(0.004));
                eloLight = mix(eloLight, vec3(dot(eloLight, vec3(0.3333))), 0.45 * smoothstep(0.5, 1.6, max(eloLight.r, eloLight.b) - min(eloLight.r, eloLight.b)));
                float eloPeak = max(eloLight.r, max(eloLight.g, eloLight.b));
                if (eloPeak > 1.0) eloLight *= (1.0 + 0.22 * (1.0 - exp(-(eloPeak - 1.0) / 0.22))) / eloPeak;
                outgoingLight = eloLight * diffuseColor.rgb;
                outgoingLight += (diffuseColor.rgb * eloRim * 0.3 + (diffuseColor.rgb * 0.8 + 0.05) * eloShine * 0.4) * eloDaylight;
                // Sombra de contato: onde uma peça encosta na outra, a luz entra menos (e puxa para o roxo).
                float eloOpen = smoothstep(0.12, 0.96, vCloth.x);
                outgoingLight *= mix(vec3(0.42, 0.33, 0.46), vec3(1.0), eloOpen);
                // Volume da roupa: clareia para cima e para a frente, escurece embaixo e nos lados.
                float eloForm = dot(normalize(normal), vec3(-0.34, 0.72, 0.6));
                outgoingLight *= mix(vec3(1.0), mix(vec3(0.7, 0.62, 0.78), vec3(1.07, 1.06, 1.03), smoothstep(-0.45, 0.8, eloForm)), step(0.25, vCloth.w));
                // Metal: faixa clara em cima e escura embaixo. Aceso: a própria cor, com qualquer luz.
                float eloPlate = dot(normalize(normal), vec3(0.34, 0.8, 0.49));
                outgoingLight *= 1.0 + max(eloMatter, 0.0) * (0.42 * smoothstep(0.66, 0.74, eloPlate) - 0.24 * smoothstep(0.2, 0.06, eloPlate));
                // Armadura pintada: espelha céu claro, horizonte escuro e chão, e o reflexo corre quando ela vira.
                if (eloCoated > 0.01) {
                    vec3 eloTurned = reflect(-normalize(vViewPosition), normalize(normal));
                    float eloUp = eloTurned.y + eloTurned.x * 0.18;
                    float eloSky = smoothstep(0.1, 0.75, eloUp) * 0.3 + smoothstep(0.5, 0.58, eloUp) * smoothstep(0.96, 0.8, eloUp) * 0.3;
                    float eloGround = smoothstep(0.12, -0.06, eloUp) * 0.34 - smoothstep(-0.35, -0.75, eloUp) * 0.2;
                    outgoingLight *= 1.0 + eloCoated * (eloSky - eloGround);
                    outgoingLight += (diffuseColor.rgb * 0.5 + 0.5) * eloCoated * 0.5 * smoothstep(0.93, 0.985, dot(eloTurned, normalize(vec3(-0.42, 0.62, 0.66)))) * eloDaylight;
                }
                outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.3 + 0.06, max(-eloMatter, 0.0));
                outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.35 + 0.05 + 0.35 * eloRim, eloLit);
                ${cosmos ? COSMOS : ''}
                #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => `elo-character-v8-${prints.length}${cosmos ? '-cosmos' : ''}`;
};
// Armação: acetato ou metal, com um reflexo do céu que não depende da posição do sol.
const frameMaterial = () => {
    const material = new THREE.MeshPhongMaterial({ name: 'Frame', vertexColors: true, shininess: 70, specular: '#8a8a8a' });
    material.onBeforeCompile = shader => {
        shader.uniforms.eloDaylight = daylight;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fx;\nvarying float vMatter;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMatter = fx.z;');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float eloDaylight;\nvarying float vMatter;')
            .replace('#include <opaque_fragment>', `
                float eloSky = dot(normalize(normal), normalize(vec3(-0.25, 0.8, 0.55)));
                float eloGloss = smoothstep(0.86, 0.97, eloSky) * mix(0.3, 0.6, vMatter) + pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0) * 0.22;
                outgoingLight = outgoingLight * mix(1.0, 1.0 + 0.9 * smoothstep(0.1, 0.8, eloSky), vMatter) + (diffuseColor.rgb * 0.35 + 0.65) * eloGloss * eloDaylight;
                #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => 'elo-frame-v1';
    return material;
};
// Lente: deixa ver o olho e tem dois riscos de luz que correm quando a cabeça vira. fx.x diz quanto ela cobre.
const lensMaterial = () => {
    const material = new THREE.MeshPhongMaterial({ name: 'Lens', vertexColors: true, transparent: true, depthWrite: false, shininess: 120, specular: '#555555' });
    material.onBeforeCompile = shader => {
        shader.uniforms.eloDaylight = daylight;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fx;\nvarying vec3 vLens;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLens = vec3(uv, fx.x);');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float eloDaylight;\nvarying vec3 vLens;')
            .replace('#include <opaque_fragment>', `
                float eloAt = (vLens.x - 0.5) * 0.86 + (vLens.y - 0.5) * 0.5 - normalize(normal).x * 0.22;
                float eloStreak = smoothstep(0.018, 0.0, abs(eloAt + 0.02) - 0.055) + 0.7 * smoothstep(0.014, 0.0, abs(eloAt - 0.095) - 0.014);
                float eloEdge = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
                float eloShine = clamp(eloStreak * (0.2 + 0.1 * smoothstep(0.35, 0.65, vLens.y)) + eloEdge * 0.35, 0.0, 0.6) * (0.25 + 0.75 * eloDaylight);
                diffuseColor.a = vLens.z + (1.0 - vLens.z) * eloShine;
                outgoingLight = mix(outgoingLight, vec3(0.92, 0.97, 1.0) * (0.3 + 0.7 * eloDaylight), eloShine / max(diffuseColor.a, 0.001) * mix(1.0, 0.62, vLens.z));
                #include <opaque_fragment>`);
    };
    material.defines = { USE_UV: '' };
    material.customProgramCacheKey = () => 'elo-lens-v1';
    return material;
};
// Vidro das skins (bolha de astronauta, viseira, máscara): deixa ver o rosto, espelha o céu e clareia na beira.
// fx.x: quanto cobre; fx.z: quanto espelha (acima de 1, o reflexo ganha as cores do arco-íris).
const visorMaterial = () => {
    const material = new THREE.MeshPhongMaterial({ name: 'Visor', vertexColors: true, transparent: true, depthWrite: false, shininess: 140, specular: '#777777' });
    material.onBeforeCompile = shader => {
        shader.uniforms.eloDaylight = daylight;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fx;\nvarying vec3 vGlass;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlass = vec3(fx.x, fx.z, position.y);');
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float eloDaylight;\nvarying vec3 vGlass;')
            .replace('#include <opaque_fragment>', `
                vec3 eloN = normalize(normal), eloV = normalize(vViewPosition), eloR = reflect(-eloV, eloN);
                float eloEdge = pow(1.0 - clamp(dot(eloN, eloV), 0.0, 1.0), 2.6), eloDay = 0.3 + 0.7 * eloDaylight, eloStrong = clamp(vGlass.y, 0.0, 1.0);
                // Janela de luz no alto, com a travessa no meio, e o chão na parte de baixo.
                float eloPane = smoothstep(0.34, 0.42, eloR.y) * smoothstep(0.86, 0.78, eloR.y) * smoothstep(0.42, 0.34, abs(eloR.x + 0.42));
                eloPane *= 1.0 - 0.75 * smoothstep(0.035, 0.015, abs(eloR.x + 0.42));
                float eloGround = smoothstep(-0.2, -0.75, eloR.y) * 0.22, eloArc = smoothstep(0.1, 0.5, eloR.y) * 0.05;
                float eloShine = clamp(eloPane * 0.8 + eloEdge * 0.85 + eloArc + eloGround * 0.4, 0.0, 0.9) * eloStrong;
                vec3 eloSheen = mix(vec3(0.9, 0.97, 1.0), 0.55 + 0.45 * cos(6.2831 * (eloR.y * 0.55 + eloR.x * 0.3 + vec3(0.0, 0.33, 0.67))), clamp(vGlass.y - 1.0, 0.0, 1.0));
                float eloCover = clamp(vGlass.x + (1.0 - vGlass.x) * clamp(vGlass.y - 1.0, 0.0, 1.0) * 0.2, 0.0, 1.0);
                diffuseColor.a = eloCover + (1.0 - eloCover) * eloShine;
                outgoingLight = mix(outgoingLight, eloSheen * eloDay, clamp(eloShine / max(diffuseColor.a, 0.001) + clamp(vGlass.y - 1.0, 0.0, 1.0) * 0.36, 0.0, 1.0));
                #include <opaque_fragment>`);
    };
    material.customProgramCacheKey = () => 'elo-visor-v1';
    return material;
};
const outlineMaterial = motion => {
    const material = new THREE.MeshBasicMaterial({ name: 'Outline', vertexColors: true, side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 60 });
    material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, motion, { eloDaylight: daylight });
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\n${SWAY_HEAD}`)
            .replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${OUTLINE};${SWAY}`);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float eloDaylight;')
            .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vec3(0.34, 0.24, 0.28) * eloDaylight;');
    };
    material.customProgramCacheKey = () => 'elo-outline-v2';
    return material;
};

// ---------- Personagem ----------
const cloneBones = (node, bones) => {
    const bone = new THREE.Bone();
    bone.name = node.name; bone.position.copy(node.position); bone.quaternion.copy(node.quaternion);
    bones.set(bone.name, bone);
    node.children.forEach(child => bone.add(cloneBones(child, bones)));
    return bone;
};

// Devolve o que o controlador de animações (character-gltf.js) precisa: modelo, ossos, animações e rosto.
export async function buildEloCharacter(look, loadGltf, strict = false) {
    const body = look.body === 'f' ? 'f' : 'm';
    const [anims, list] = await Promise.all([loadGltf(`elo/${body}-anims`), choosePieces(look, loadGltf, strict)]);
    const { bones: order, grips, sit } = anims.scene.userData;
    const bones = new Map(), model = new THREE.Group();
    model.add(cloneBones(anims.scene.getObjectByName('Root'), bones));
    model.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(order.map(name => bones.get(name)));

    const geometry = assemble(list, look), motion = { eloTime: { value: 0 }, eloMotion: { value: 0 } };
    const toon = { gradientMap: toonRamp() };
    const bodyMaterial = new THREE.MeshToonMaterial({ name: 'Elo', vertexColors: true, ...toon }), faceMaterial = new THREE.MeshToonMaterial({ name: 'Face', ...toon });
    shade(bodyMaterial, motion, geometry.userData.prints, geometry.userData.cosmos); shade(faceMaterial, motion);
    const face = createEloFace(look, faceMaterial);

    const skin = (g, material) => {
        const mesh = new THREE.SkinnedMesh(g, material);
        mesh.bind(skeleton, new THREE.Matrix4());
        mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 1.5); // fixa: serve a todas as poses
        return mesh;
    };
    const top = Math.max(...geometry.groups.map(g => g.materialIndex)), worn = [frameMaterial, lensMaterial, visorMaterial].slice(0, top === 4 ? 3 : top > 1 ? 2 : 0).map(make => make());
    const mesh = skin(geometry, [bodyMaterial, faceMaterial, ...worn]);
    mesh.name = 'EloBody'; mesh.castShadow = true; mesh.userData.character = true;
    model.add(mesh);
    // O contorno é a mesma malha, um pouco inflada e vista por dentro; de longe ele não aparece e nem é desenhado.
    const shell = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color', 'skinIndex', 'skinWeight', 'fx']) shell.setAttribute(name, geometry.attributes[name]);
    shell.setIndex(geometry.index);
    shell.setDrawRange(0, geometry.userData.outlined);
    const outline = outlineMaterial(motion), lod = new THREE.LOD();
    lod.name = 'EloOutline';
    const line = skin(shell, outline);
    lod.addLevel(line, 0); lod.addLevel(new THREE.Object3D(), OUTLINE_UNTIL);
    model.add(lod);

    const clips = new Map(anims.animations.map(c => [c.name, c]));
    // Vale a peça das pernas efetivamente carregada, mesmo quando a pessoa misturou skins.
    const skirt = list.some(({ piece, only }) => piece.painted && (!only || only('legs')) &&
        piece.parts.some(p => p.name === 'legs' && p.tone.some(i => piece.tones[i]?.sway)));
    if (skirt && clips.has('SitSkirt')) clips.set('Sit', clips.get('SitSkirt'));
    // De longe, a mesma pessoa com menos triângulos (character-light.js). lighten() prepara; setFar() escolhe.
    let light = null, gone = false;
    return {
        lighten: async () => {
            const { lightGeometry } = await import('./character-light.js');
            if (gone || light) return;
            light = await lightGeometry(geometry, geometry.userData.outlined);
            if (gone) { light.body.dispose(); light.shell.dispose(); }
        },
        setFar: far => { mesh.geometry = far && light ? light.body : geometry; line.geometry = far && light ? light.shell : shell; },
        elo: true, body, model, bones, skeleton, face, clips,
        grips: new Map(Object.entries(grips).map(([id, g]) => [id, { q: new THREE.Quaternion(...g.q), p: new THREE.Vector3(...g.p) }])),
        sitPose: { height: sit.y - THIGH, back: -sit.z },
        setMotion: (time, amount) => { motion.eloTime.value = time; motion.eloMotion.value = amount; },
        dispose: () => { gone = true; light?.body.dispose(); light?.shell.dispose(); face.dispose(); geometry.dispose(); shell.dispose(); skeleton.dispose(); [bodyMaterial, faceMaterial, outline, ...worn].forEach(m => m.dispose()); }
    };
}
