// Recanto do Elo: as casas por fora, modeladas e pintadas no Blender (scripts/blender/houses.py).
//
// Uso: node scripts/recanto-houses.mjs [casa]   (Blender: ver scripts/blender/run.mjs). ELO_DRAFT=1 faz uma prova rápida.
//
// Grava public/recanto/models/houses/<casa>.glb. Cada nó é uma parte (top, porch, post, frame, leaf, window) com a malha
// de cada material: detail (quadro de textura da casa), glass (o mesmo quadro, aceso à noite), roof e wall (azulejos que
// se repetem). No alfa das texturas, 1 é cor própria e 0,5 é "pinta com a cor do casal"; _TINT diz qual: 0 nenhuma, 1 telhado,
// 2 parede, 3 porta. _LIGHT é a luz de contato dos azulejos. extras: onde sai a fumaça (smoke), ficam os lampiões
// (lamps) e as colunas da porta (posts).

import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { writeGlb } from './blender/glb.mjs';
import { blender, draft } from './blender/run.mjs';
import { RECANTO_HOUSE_IDS } from '../shared/recanto-house.js';

const OUT = resolve('public/recanto/models/houses'), filter = process.argv[2] || '';
const TINTS = [null, 'roof', 'wall', 'door'];

await mkdir(OUT, { recursive: true });
for (const id of RECANTO_HOUSE_IDS) {
    if (filter && filter !== id) continue;
    await blender('houses.py', id, [1024, draft ? 4 : 48], async base => {
        const made = await writeGlb(join(OUT, `${id}.glb`), {
            ...JSON.parse(await readFile(`${base}.json`, 'utf8')),
            materialOf: piece => (piece.kind === 'tile' ? piece.tint : piece.kind),
            textures: { detail: `${base}.png`, glass: `${base}.png`, roof: `${base}-roof.png`, wall: `${base}-wall.png` },
            data: (piece, v) => ({ _TINT: [Math.max(0, TINTS.indexOf(piece.tint))], _LIGHT: [piece.light ? Math.round(piece.light[v] * 255) : 255] })
        });
        console.log(`${id}.glb`.padEnd(16), `${made.kb} KB`.padStart(7), `${made.triangles} triângulos`, made.parts.join(', '));
    });
}
