// Recanto do Elo: o mapa, as plantações, os animais, os móveis e as ferramentas, modelados e pintados no Blender (nature, crops, animals, farm,
// plaza, town, furniture e tools.py, em scripts/blender).
//
// Uso: node scripts/recanto-world.mjs [nature|crops|animals|farm|ground|plaza|town|furniture|tools]   (Blender: ver scripts/blender/run.mjs).
// ELO_DRAFT=1 faz uma prova rápida; ELO_OUT grava em outra pasta.
//
// Grava public/recanto/models/<arquivo>.glb, com um nó por modelo. Materiais (src/recanto/painted.js):
//   detail  quadro pintado · indoor  o mesmo, sem neve · glass  o mesmo quadro, aceso à noite · leaf  folhagem, com a cor da estação · os outros são
//   azulejos que se repetem (telha, tábua, pedra). _LEAF: claro/escuro, vento e par de tons. _LIGHT: luz de contato e a cor do azulejo (raiz).
//   _SKY: quanto do céu o ponto enxerga (a neve não cai debaixo de telhado). _BONES: os dois ossos do ponto e o peso do segundo.
// O chão (ground.py) vira três texturas em public/recanto/textures/.

import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { skyAbove, writeGlb } from './blender/glb.mjs';
import { blender, draft } from './blender/run.mjs';

const OUT = resolve(process.env.ELO_OUT || 'public/recanto/models'), filter = process.argv[2] || '';
const PACKS = { nature: ['nature.py', 1024], crops: ['crops.py', 1024], animals: ['animals.py', 1024], farm: ['farm.py', 2048], plaza: ['plaza.py', 1024], town: ['town.py', 2048], furniture: ['furniture.py', 2048], tools: ['tools.py', 1024] };
const byte = v => Math.max(0, Math.min(255, Math.round(v)));

for (const [name, [script, size]] of Object.entries(PACKS)) {
    if (filter && filter !== name) continue;
    await blender(script, name, [size, draft ? 4 : 48], async base => {
        const { pieces, extras } = JSON.parse(await readFile(`${base}.json`, 'utf8')), indoor = name === 'furniture' || name === 'tools', textures = { [indoor ? 'indoor' : 'detail']: `${base}.png`, glass: `${base}.png` };
        if (existsSync(`${base}-leaf.json`)) { pieces.push(...JSON.parse(await readFile(`${base}-leaf.json`, 'utf8'))); textures.leaf = `${base}-leaf.png`; }
        (extras?.tiles || []).forEach(tile => { textures[tile] = `${base}-${tile}.png`; });
        const open = indoor || ['nature', 'crops', 'animals'].includes(name) ? null : skyAbove(pieces.filter(piece => piece.kind !== 'leaf')), sky = (piece, v) => (name === 'crops' ? { _SKY: [105] } : open ? { _SKY: [byte(open(piece, v) * 255)] } : {}); // na horta cai pouca neve: o fruto tem de aparecer
        const made = await writeGlb(join(OUT, `${name}.glb`), {
            pieces, extras, textures,
            materialOf: piece => (piece.kind === 'tile' ? piece.tint : indoor && piece.kind === 'detail' ? 'indoor' : piece.kind),
            data: (piece, v) => (piece.skin ? { _BONES: piece.skin.slice(v * 3, v * 3 + 3) } : piece.kind === 'leaf' ? { _LEAF: [byte(piece.light[v] * 200), byte(piece.sway[v] * 255), piece.slot, 0] } : piece.kind === 'tile' ? { ...sky(piece, v), _LIGHT: [byte((0.38 + 0.62 * Math.min(1, piece.light[v] * 1.25)) * 255), ...piece.color.map(c => byte(Math.sqrt(c) * 255))] } : sky(piece, v)),
            error: piece => (piece.kind === 'leaf' ? 0 : name === 'nature' ? 0.006 : indoor || name === 'crops' || name === 'animals' ? 0.002 : 0.004),
            pattern: /^(POSITION|NORMAL|TEXCOORD_0)$/
        });
        console.log(`${name}.glb`, `${made.kb} KB`, `${made.triangles} triângulos\n  ${made.parts.join(' · ')}`);
    });
}

if (!filter || filter === 'ground') await blender('ground.py', 'ground', [], async base => {
    const dir = resolve('public/recanto/textures');
    await mkdir(dir, { recursive: true });
    for (const tile of ['grass', 'earth', 'cobble']) {
        const { size } = await sharp(`${base}-${tile}.png`).removeAlpha().webp({ quality: 78, effort: 6 }).toFile(join(dir, `${tile}.webp`));
        console.log(`${tile}.webp`, `${Math.round(size / 1024)} KB`);
    }
});
