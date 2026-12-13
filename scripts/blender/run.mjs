// Chama o Blender sem janela para os geradores (recanto-painted.mjs e recanto-houses.mjs).
// Procura o programa na variável BLENDER ou em ../ferramentas/blender/<versão>/, ao lado do repositório. Feito e testado
// com o Blender 4.5 LTS (blender.org); ninguém precisa dele para rodar ou publicar o app, só para refazer estes modelos.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

export const draft = Boolean(process.env.ELO_DRAFT); // prova rápida: luz mais granulada

const program = () => {
    const home = resolve('../ferramentas/blender'), name = process.platform === 'win32' ? 'blender.exe' : 'blender';
    const found = [process.env.BLENDER, ...(existsSync(home) ? readdirSync(home).map(dir => join(home, dir, name)) : [])].find(file => file && existsSync(file));
    if (!found) throw new Error('Blender não encontrado: baixe o 4.5 LTS em blender.org e aponte a variável BLENDER para o programa.');
    return found;
};

// Roda scripts/blender/<script> e entrega a `use` o caminho (sem extensão) dos arquivos que ele gravou.
export const blender = async (script, name, args, use) => {
    const dir = await mkdtemp(join(tmpdir(), 'elo-')), base = join(dir, name);
    try {
        execFileSync(program(), ['-b', '--factory-startup', ...(process.env.ELO_BLENDER_THREADS ? ['-t', process.env.ELO_BLENDER_THREADS] : []), '--python-exit-code', '1', '-P', `scripts/blender/${script}`, '--', name, base, ...args.map(String)], { stdio: ['ignore', 'ignore', 'inherit'] });
        await use(base);
    } finally { await rm(dir, { recursive: true, force: true }); }
};
