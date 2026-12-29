// Fotos dos itens para as janelas do Recanto (public/recanto/fotos/<grupo>-<id>.webp), tiradas dos modelos do jogo, sem fundo.
// Roda no navegador, com o `npm run dev` ligado: abra o app, cole no console e salve os arquivos que baixarem:
//   (await import('/scripts/recanto-fotos.js')).baixar('movel')          // um grupo inteiro
//   (await import('/scripts/recanto-fotos.js')).baixar('movel', ['bed_king'])
// Refazer quando um modelo mudar. tests/recanto-jogos.test.mjs confere se não falta nenhuma.
import * as THREE from 'three';
import { loadCharacter } from '/src/recanto/character-gltf.js';
import { defaultRecantoLook } from '/src/recanto/appearance.js';
import { createCritter } from '/src/recanto/critters.js';
import { loadWorldAssets, loadInteriorAssets } from '/src/recanto/world-assets.js';
import { RECANTO_VILLAGERS } from '/shared/recanto-vila.js';
import { RECANTO_FURNITURE } from '/shared/recanto-house.js';
import { RECANTO_GARDEN_DECOR } from '/shared/recanto-garden.js';
import { RECANTO_CATCH, RECANTO_RODS } from '/shared/recanto-fishing.js';

const SS = 2;
let studio = null;
const open = () => {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.3;
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4e0', 2.4); sun.position.set(-2.4, 5, 4.5);
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9c6a8', 1.5), sun);
    return { renderer, scene };
};
const shoot = async (obj, W, H, { yaw = .5, up = .3, view = null, margin = 1.06, near = 1 } = {}) => {
    studio ||= open(); const { renderer, scene } = studio;
    renderer.setSize(W * SS, H * SS, false); scene.add(obj); obj.updateMatrixWorld(true);
    const box = view || new THREE.Box3().setFromObject(obj, true), mid = box.getCenter(new THREE.Vector3()), cam = new THREE.PerspectiveCamera(18, W / H, .05, 60);
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up));
    // Chega perto até os cantos da caixa encostarem na borda da foto.
    let dist = near; const at = new THREE.Vector3();
    const fits = d => { cam.position.copy(mid).addScaledVector(dir, d); cam.lookAt(mid); cam.updateMatrixWorld(true); for (let i = 0; i < 8; i++) { at.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam); if (Math.abs(at.x) * margin > 1 || Math.abs(at.y) * margin > 1) return false; } return true; };
    while (!fits(dist)) dist *= 1.04;
    renderer.render(scene, cam); scene.remove(obj);
    const out = new OffscreenCanvas(W, H), ctx = out.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(renderer.domElement, 0, 0, W, H);
    return out.convertToBlob({ type: 'image/webp', quality: .84 });
};
const build = model => { const g = new THREE.Group(); model.parts.forEach(p => { const m = new THREE.Mesh(p.geometry, p.material); m.applyMatrix4(p.matrix); g.add(m); }); return g; };

const OBRAS = { galinheiro: 'ChickenCoop', celeiro: 'Barn', silo: 'Silo', moinho: 'Windmill', caixa: 'WaterTower', galpao: 'OpenBarn' };
export const IDS = { morador: RECANTO_VILLAGERS.map(p => p.id), bicho: ['chicken', 'cow', 'alpaca'], maquina: ['batedeira', 'queijeira', 'tear'], ferramenta: ['hoe', 'can', 'sickle', 'seeder'], obra: Object.keys(OBRAS), quintal: Object.keys(RECANTO_GARDEN_DECOR), movel: Object.keys(RECANTO_FURNITURE), peixe: RECANTO_CATCH.map(c => c.id), vara: RECANTO_RODS.map((_, i) => i) };
export async function itemPhoto(kind, id, clip = 'Talk', time = .5) {
    if (kind === 'morador') {
        const p = RECANTO_VILLAGERS.find(v => v.id === id), c = await loadCharacter({ ...defaultRecantoLook(), ...p.look });
        c.group.rotation.y = .42; for (let i = 0; i < 8; i++) c.update(1 / 30, false);
        const d = c.debug; d.mixer.stopAllAction(); d.mixer.clipAction(d.clips.get(clip)).reset().play(); d.mixer.setTime(time);
        const blob = await shoot(c.group, 420, 640, { yaw: 0, up: .06, margin: 1, view: new THREE.Box3(new THREE.Vector3(-.52, .34, -.1), new THREE.Vector3(.52, 1.86, .1)) }); c.dispose(); return blob;
    }
    if (kind === 'bicho') { const c = await createCritter(id, 0); for (let i = 0; i < 20; i++) c.update(1 / 30, i / 30, {}); return shoot(c.object, 240, 240, { yaw: -.75, up: .14 }); }
    if (kind === 'maquina') { const w = await loadWorldAssets(), g = build(w.get('farm', { batedeira: 'Batedeira', queijeira: 'Queijeira', tear: 'Tear' }[id])), [n, y, z] = { batedeira: ['BatedeiraSpin', 1, .1], queijeira: ['QueijeiraSpin', .95, 0], tear: ['TearSlide', .82, .14] }[id], m = build(w.get('farm', n)); m.position.set(0, y, z); g.add(m); return shoot(g, 288, 240, { yaw: .5, up: .3 }); }
    if (kind === 'ferramenta') { const g = new THREE.Group(); g.add(build((await loadWorldAssets()).get('tools', { hoe: 'HandHoe', can: 'HandCan', sickle: 'HandSickle', seeder: 'HandSeeds' }[id]))); g.rotation.x = { hoe: 1.9, sickle: 2.2 }[id] || 0; const out = new THREE.Group(); out.add(g); if (id === 'hoe') g.rotation.y = 0; return shoot(out, 220, 240, { yaw: { can: 1.2, hoe: 1.1, sickle: 1.4, seeder: .25 }[id], up: .15 }); }
    if (kind === 'peixe' || kind === 'vara') { // de lado: o peixe com a cabeça para a esquerda, a vara com a ponta para a direita
        const tools = await loadWorldAssets(), g = build(tools.get('tools', kind === 'vara' ? RECANTO_RODS[id].model : RECANTO_CATCH.find(c => c.id === id).model)), lying = id === 'bota' || id === 'concha';
        return shoot(g, 288, kind === 'vara' ? 120 : 176, { yaw: kind === 'vara' ? -Math.PI / 2 + .12 : lying ? .45 : Math.PI / 2 - .3, up: lying ? .3 : .1, near: .2 });
    }
    if (kind === 'obra') { const w = await loadWorldAssets(), g = build(w.get('farm', OBRAS[id])); if (id === 'moinho') { const sails = build(w.get('farm', 'WindmillSails')); sails.position.set(0, 4.72, 1.42); g.add(sails); } return shoot(g, 420, 420, { yaw: .55, up: .22 }); }
    const def = kind === 'movel' ? RECANTO_FURNITURE[id] : RECANTO_GARDEN_DECOR[id], model = kind === 'movel' ? (await loadInteriorAssets()).get(def.model) : (await loadWorldAssets()).get('nature', def.model);
    return shoot(build(model), 288, 240, { yaw: .5, up: kind === 'movel' ? .38 : .3 });
}

export async function baixar(kind, ids = IDS[kind]) {
    for (const id of ids) { const a = document.createElement('a'); a.href = URL.createObjectURL(await itemPhoto(kind, id)); a.download = `${kind}-${id}.webp`; a.click(); await new Promise(r => setTimeout(r, 150)); }
}
