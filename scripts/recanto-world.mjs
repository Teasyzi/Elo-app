// Recanto do Elo: o mapa modelado e pintado no Blender (nature.py, farm.py, plaza.py e town.py, em scripts/blender).
//
// Uso: node scripts/recanto-world.mjs [nature|farm|ground|plaza|town]   (Blender: ver scripts/blender/run.mjs). ELO_DRAFT=1 faz uma prova rápida.
//
// Grava public/recanto/models/<arquivo>.glb, com um nó por modelo. Materiais (src/recanto/painted.js):
//   detail  quadro pintado · glass  o mesmo quadro, aceso à noite · leaf  folhagem, com a cor da estação · os outros são
//   azulejos que se repetem (telha, tábua, pedra). _LEAF: claro/escuro, vento e par de tons. _LIGHT: luz de contato e a cor do azulejo (raiz).
//   _SKY: quanto do céu o ponto enxerga (a neve não cai debaixo de telhado).
// O chão (ground.py) vira três texturas em public/recanto/textures/.

import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { skyAbove, writeGlb } from './blender/glb.mjs';
import { blender, draft } from './blender/run.mjs';

const OUT = resolve('public/recanto/models'), filter = process.argv[2] || '';
const PACKS = { nature: ['nature.py', 1024], farm: ['farm.py', 2048], plaza: ['plaza.py', 1024], town: ['town.py', 2048] };
const byte = v => Math.max(0, Math.min(255, Math.round(v)));

for (const [name, [script, size]] of Object.entries(PACKS)) {
    if (filter && filter !== name) continue;
    await blender(script, name, [size, draft ? 4 : 48], async base => {
        const { pieces, extras } = JSON.parse(await readFile(`${base}.json`, 'utf8')), textures = { detail: `${base}.png`, glass: `${base}.png` };
        if (existsSync(`${base}-leaf.json`)) { pieces.push(...JSON.parse(await readFile(`${base}-leaf.json`, 'utf8'))); textures.leaf = `${base}-leaf.png`; }
        (extras?.tiles || []).forEach(tile => { textures[tile] = `${base}-${tile}.png`; });
        const open = name === 'nature' ? null : skyAbove(pieces.filter(piece => piece.kind !== 'leaf')), sky = (piece, v) => (open ? { _SKY: [byte(open(piece, v) * 255)] } : {});
        const made = await writeGlb(join(OUT, `${name}.glb`), {
            pieces, extras, textures,
            materialOf: piece => (piece.kind === 'tile' ? piece.tint : piece.kind),
            data: (piece, v) => (piece.kind === 'leaf' ? { _LEAF: [byte(piece.light[v] * 200), byte(piece.sway[v] * 255), piece.slot, 0] } : piece.kind === 'tile' ? { ...sky(piece, v), _LIGHT: [byte((0.38 + 0.62 * Math.min(1, piece.light[v] * 1.25)) * 255), ...piece.color.map(c => byte(Math.sqrt(c) * 255))] } : sky(piece, v)),
            error: piece => (piece.kind === 'leaf' ? 0 : name === 'nature' ? 0.006 : 0.004),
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
