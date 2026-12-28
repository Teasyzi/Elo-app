// A web serve os próprios arquivos. O APK busca os mesmos bytes na revisão pública
// em que os modelos foram modificados. Uma atualização futura não altera um APK antigo.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Pela pasta do projeto, e não pela pasta de onde o comando foi chamado.
const project = fileURLToPath(new URL('..', import.meta.url));
const directory = 'recanto/models/elo';
const skin = /^skin-[a-z0-9-]+\.glb$/;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', cwd: project }).trim();

export function skinManifest(android) {
    const folder = resolve(project, 'public', directory);
    const names = readdirSync(folder).filter(file => skin.test(file)).sort();
    if (!names.length) throw new Error('Faltam os modelos das skins.');
    const hashes = Object.fromEntries(names.map(name => [
        name, createHash('sha256').update(readFileSync(resolve(folder, name))).digest('hex')
    ]));
    if (!android) return { hashes, remote: '' };
    const path = 'public/' + directory + '/skin-*.glb';
    if (git('status', '--porcelain', '--untracked-files=all', '--', path)) {
        throw new Error('Antes de gerar o APK, faça commit e push das skins do catálogo.');
    }
    const revision = git('log', '-1', '--format=%H', '--', path);
    if (!/^[a-f0-9]{40}$/.test(revision)) throw new Error('Revisão das skins indisponível.');
    return { hashes, remote: 'https://raw.githubusercontent.com/Teasyzi/Elo-app/' + revision + '/public/' + directory + '/' };
}

// O Vite limpa o diretório de saída antes de emitir os arquivos do app.
export function androidPublic() {
    return {
        name: 'elo-android-public',
        apply: 'build',
        writeBundle({ dir }) {
            const root = resolve(project, 'public');
            cpSync(root, dir, {
                recursive: true,
                filter(file) {
                    const parts = relative(root, file).split(sep);
                    const name = parts.pop();
                    return parts.join('/') !== directory || !skin.test(name);
                }
            });
        }
    };
}
