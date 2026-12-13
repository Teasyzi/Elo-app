// Recanto do Elo · sons gravados: recorta, limpa e junta tudo num arquivo só.
// Uso: node scripts/recanto-sounds.mjs <pasta com as gravações originais>   (precisa do ffmpeg no PATH)
// Entrada: um arquivo por gravação do freesound.org, com o número no nome (ex.: vaca-163727.ogg).
// Saída: public/recanto/sounds/recanto.mp3 e src/recanto/sound-bank.js (onde cada som começa e quanto dura).
// Todas as gravações são CC0 (conferido em 13/12/2026); a lista de autores está em docs/RECANTO-DO-ELO.md §28.24.

import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const RATE = 44100, GAP = 0.09, MARK = 0.1; // MARK: estalo que o jogo procura para acertar o relógio do mp3
const FROM = process.argv[2];
if (!FROM) { console.error('Diga a pasta das gravações originais.'); process.exit(1); }
const files = readdirSync(FROM);

const CLEAN = 'highpass=f=90,afftdn=nr=14:nf=-38';
const BIRDS = 'highpass=f=170,lowpass=f=5200,afftdn=nr=24:nf=-30'; // gravação ao ar livre, com passarinho e vento
// nome: [[gravação, início, fim, filtros]…], volume médio (dB). Várias versões tocam alternadas.
const SOUNDS = {
    cow_idle: [-19, [163727, 0.22, 2.35, CLEAN], [867553, 1.0, 2.1, CLEAN], [401636, 2.65, 3.78, BIRDS]],
    cow_happy: [-19, [867553, 1.0, 2.1, CLEAN], [401636, 1.28, 2.15, BIRDS]],
    cow_hungry: [-18, [163727, 0.22, 2.35, CLEAN]],
    chicken_idle: [-23, [764586, 1.95, 3.15, CLEAN], [764586, 9.0, 10.0, CLEAN], [456803, 8.05, 9.2, CLEAN]],
    chicken_happy: [-20, [456803, 4.66, 5.22, CLEAN], [456803, 1.15, 1.72, CLEAN]],
    chicken_ready: [-20, [456803, 6.38, 7.86, CLEAN]],
    chicken_hungry: [-21, [456803, 1.15, 1.72, CLEAN], [764586, 4.55, 5.0, CLEAN]],
    chicken_flee: [-18, [316920, 0.2, 0.72, CLEAN], [316920, 0.0, 1.0, CLEAN]],
    alpaca_idle: [-22, [201983, 5.82, 6.5, BIRDS], [201983, 8.08, 8.72, BIRDS]],
    alpaca_happy: [-21, [868310, 0.02, 0.53, CLEAN]],
    alpaca_hungry: [-21, [868310, 0.02, 0.53, CLEAN], [201983, 8.08, 8.72, BIRDS]],
    step_grass: [-27, [521587, 0.07, 0.36], [521587, 0.79, 1.02], [521587, 1.47, 1.78], [521587, 2.26, 2.56], [521587, 3.06, 3.36], [521587, 3.81, 4.06]],
    step_wood: [-27, [405115, 0.2, 0.5], [405115, 1.16, 1.45], [405115, 1.92, 2.3], [405115, 2.95, 3.28]],
    step_stone: [-28, [834027, 0.88, 1.14], [834027, 1.81, 2.1], [834027, 3.64, 3.92], [834027, 4.58, 4.86]],
    jump: [-25, [494797, 0.02, 0.33]],
    land: [-22, [646664, 0.5, 0.78, 'highpass=f=60,lowpass=f=6500'], [422969, 0.14, 0.42, 'lowpass=f=7000']],
    till: [-20, [849840, 0.02, 0.64], [593403, 5.32, 5.85, 'highpass=f=80']],
    plant: [-23, [651292, 0.0, 0.36], [328936, 1.82, 2.5, 'highpass=f=120']],
    water: [-22, [498503, 3.0, 4.15, 'highpass=f=150'], [498503, 5.6, 6.75, 'highpass=f=150']],
    refill: [-20, [418417, 0.02, 1.5, 'highpass=f=80']],
    harvest: [-21, [387083, 0.08, 0.3, 'highpass=f=100'], [489940, 0.11, 0.42, 'highpass=f=250']],
    eat: [-20, [718593, 0.12, 0.92]]
};

const cut = ([id, from, to, filters], soft = 0.006) => {
    const file = files.find(f => f.includes(`-${id}.`));
    if (!file) throw new Error(`Falta a gravação ${id}`);
    const len = to - from, out = Math.min(0.12, len * 0.3);
    // Os filtros rodam com folga antes do corte, para o redutor de ruído já ter "ouvido" o fundo.
    const lead = Math.min(from, 0.8);
    const chain = [filters, `atrim=start=${lead}:end=${lead + len}`, 'asetpts=N/SR/TB', `afade=t=in:d=${soft}`, `afade=t=out:st=${len - out}:d=${out}`].filter(Boolean).join(',');
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(from - lead), '-t', String(lead + len + 0.3), '-i', path.join(FROM, file), '-ac', '1', '-ar', String(RATE), '-af', chain, '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
    return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - raw.length % 4));
};
// Volume: média da parte que soa (ignora o silêncio) no valor pedido; o que estourar é amaciado, sem corte seco.
const level = (pcm, db) => {
    const peak = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    let sum = 0, n = 0;
    for (let i = 0; i + 441 <= pcm.length; i += 441) { let e = 0; for (let k = 0; k < 441; k++) e += pcm[i + k] ** 2; e /= 441; if (Math.sqrt(e) > peak * 0.06) { sum += e; n++; } }
    const gain = 10 ** (db / 20) / Math.max(1e-5, Math.sqrt(sum / Math.max(1, n)));
    return pcm.map(v => { const x = v * gain, a = Math.abs(x); return a < 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); });
};

const parts = [new Float32Array(Math.round(RATE * (MARK + GAP * 2)))];
for (let i = 0; i < 24; i++) parts[0][Math.round(RATE * MARK) + i] = i < 12 ? 0.95 : -0.95;
let at = parts[0].length;
const bank = {};
for (const [name, [db, ...takes]] of Object.entries(SOUNDS)) {
    bank[name] = takes.map(take => {
        const pcm = level(cut(take, name === 'water' || name === 'refill' ? 0.08 : undefined), db), start = at;
        parts.push(pcm, new Float32Array(Math.round(RATE * GAP)));
        at += pcm.length + Math.round(RATE * GAP);
        return [+(start / RATE).toFixed(4), +(pcm.length / RATE).toFixed(3)];
    });
}
const all = new Float32Array(at);
let p = 0; for (const part of parts) { all.set(part, p); p += part.length; }
mkdirSync('public/recanto/sounds', { recursive: true });
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', 'public/recanto/sounds/recanto.mp3'], { input: Buffer.from(all.buffer) });
writeFileSync('src/recanto/sound-bank.js', `// Gerado por scripts/recanto-sounds.mjs. Não edite à mão.
// Cada som: lista de versões [início, duração] em segundos dentro de public/recanto/sounds/recanto.mp3.
export const SOUND_MARK = ${MARK};
export const SOUND_BANK = {
${Object.entries(bank).map(([k, v]) => `    ${k}: ${JSON.stringify(v)}`).join(',\n')}
};
`);
console.log(`${Object.values(bank).flat().length} sons, ${(at / RATE).toFixed(1)} s`);
