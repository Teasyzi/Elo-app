// Miniaturas das skins para a loja: public/recanto/skins/<id>.webp (384 × 512, fundo transparente).
// Roda no navegador, com o servidor de desenvolvimento aberto (`npm run dev`), porque usa o personagem do jogo:
//
//   const { skinPhoto, SKIN_IDS } = await import('/scripts/characters/photos.js');
//   const blob = await skinPhoto('m-king');
//
// Skin nova: gere a miniatura dela e salve com o nome do id. Sem miniatura, a loja mostra o emoji.
//
// Aba "Personagem": public/recanto/looks/<campo>-<valor>-<corpo>.webp (288 × 288), uma por opção com foto:
//
//   const { lookPhoto, LOOK_PHOTOS } = await import('/scripts/characters/photos.js');
//   for (const [key, value, body] of LOOK_PHOTOS) await lookPhoto(key, value, body);

import * as THREE from 'three';
import { loadCharacter } from '/src/recanto/character-gltf.js';
import { defaultRecantoLook } from '/src/recanto/appearance.js';
import { LOOK_SECTIONS, lookOptions } from '/src/recanto/look.js';
import { RECANTO_SKINS, RECANTO_SKIN_IDS, RECANTO_WEAR_PARTS } from '/shared/recanto-skins.js';

export const SKIN_IDS = RECANTO_SKIN_IDS;
const W = 384, H = 512, SS = 2;
let studio = null;

const openStudio = () => {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(W * SS, H * SS, false);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.3;
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4e0', 2.4);
    sun.position.set(-2.4, 5, 4.5);
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9c6a8', 1.5), sun);
    return { renderer, scene };
};

// Cada tema com um rosto diferente, sempre o mesmo para o casal de skins.
const FACES = [['#edb98a', '#4a312c'], ['#f7d8c0', '#2a1d18'], ['#9b5e3c', '#2a1d18'], ['#c9875b', '#6b3f2a']];

export async function skinPhoto(id) {
    studio ||= openStudio();
    const { renderer, scene } = studio, skin = RECANTO_SKINS[id];
    const n = [...skin.theme].reduce((sum, c) => sum + c.charCodeAt(0), 0), [tone, hairColor] = FACES[n % FACES.length];
    const hair = skin.body === 'f' ? ['long', 'bob', 'bun'][n % 3] : ['short', 'curly'][n % 2];
    const char = await loadCharacter({ ...defaultRecantoLook(), body: skin.body, hair, hairColor, skin: tone, wear: Object.fromEntries(RECANTO_WEAR_PARTS.map(part => [part, id])) }, { strict: true });
    scene.add(char.group);
    char.group.rotation.y = 0.32;
    for (let i = 0; i < 6; i++) char.update(1 / 30, false);
    // Enquadra pela altura da skin (chapéu, penas e auréola entram na foto).
    char.group.updateMatrixWorld(true);
    let top = 1.6;
    char.group.traverse(o => { if (o.isSkinnedMesh && o.geometry.attributes.fx) { o.geometry.computeBoundingBox(); top = Math.max(top, o.geometry.boundingBox.max.y * o.getWorldScale(new THREE.Vector3()).y); } });
    const height = top + 0.2, cam = new THREE.PerspectiveCamera(18, W / H, 0.1, 40), dist = Math.max(height, 1.75) / 2 / Math.tan(THREE.MathUtils.degToRad(9));
    cam.position.set(0, height / 2 + 0.42, dist);
    cam.lookAt(0, height / 2 - 0.09, 0);
    renderer.render(scene, cam);
    const out = new OffscreenCanvas(W, H), ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderer.domElement, 0, 0, W, H);
    scene.remove(char.group);
    char.dispose();
    return out.convertToBlob({ type: 'image/webp', quality: 0.82 });
}

export const LOOK_PHOTOS = LOOK_SECTIONS.flatMap(section => ['m', 'f'].filter(body => !section.only || section.only({ body }))
    .flatMap(body => section.fields.filter(f => f.as === 'cards').flatMap(f => lookOptions(f, { body }).map(([value]) => [f.key, value, body]))));
const CROP = { hair: [1.3, 0.92], facialHair: [1.2, 0.66], glasses: [1.29, 0.6], top: [0.54, 1.14] }; // altura do meio e tamanho (m)

export async function lookPhoto(key, value, body) {
    studio ||= openStudio();
    const { renderer, scene } = studio, side = 288, [y, span] = CROP[key];
    renderer.setSize(side * SS, side * SS, false);
    const base = { ...defaultRecantoLook(), body, hair: body === 'f' ? 'long' : 'short', hairColor: '#6b3f2a', facialHairColor: '#6b3f2a', topColor: '#3aa0e8', glassesColor: '#2a1052' };
    const char = await loadCharacter({ ...base, [key]: value });
    scene.add(char.group);
    char.group.rotation.y = 0.38;
    for (let i = 0; i < 6; i++) char.update(1 / 30, false);
    const cam = new THREE.PerspectiveCamera(18, 1, 0.1, 40);
    cam.position.set(0, y + 0.1, span / 2 / Math.tan(THREE.MathUtils.degToRad(9)));
    cam.lookAt(0, y, 0);
    renderer.render(scene, cam);
    const out = new OffscreenCanvas(side, side), ctx = out.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(renderer.domElement, 0, 0, side, side);
    scene.remove(char.group);
    char.dispose();
    renderer.setSize(W * SS, H * SS, false);
    return out.convertToBlob({ type: 'image/webp', quality: 0.82 });
}
