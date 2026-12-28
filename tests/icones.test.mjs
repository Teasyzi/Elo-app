// O build joga fora as regras de ícone que o app não usa; nenhum ícone usado pode ir junto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eloPhosphorWoff2, phosphorIconNames } from '../scripts/vite-plugins.mjs';

const source = weight => {
    const id = new URL(`../node_modules/@phosphor-icons/web/src/${weight}/style.css`, import.meta.url);
    return { id: id.pathname, css: readFileSync(id, 'utf8') };
};
const rules = css => new Set([...css.matchAll(/\.ph-([a-z0-9-]+):before/g)].map(m => m[1]));

test('o CSS de ícones do build tem só os que o app cita, e todos eles', () => {
    const names = phosphorIconNames();
    for (const weight of ['bold', 'fill']) {
        const { id, css } = source(weight);
        const plugin = eloPhosphorWoff2();
        plugin.buildStart();
        const all = rules(css), kept = rules(plugin.transform.call({ environment: { mode: 'build' } }, css, id));
        assert.deepEqual([...kept].sort(), [...all].filter(n => names.has(n)).sort());
        assert.ok(kept.size < all.size / 2, `${weight}: ${kept.size} de ${all.size}`);
    }
});

test('ícones citados direto e os guardados em catálogos são achados', () => {
    const names = phosphorIconNames();
    // `ph-${item.icon}`: o nome só aparece entre aspas no catálogo.
    for (const name of ['heart', 'bag', 'house', 'chat-circle-dots', 'lightning']) assert.ok(names.has(name), name);
});

test('no servidor de desenvolvimento nenhum ícone é cortado', () => {
    const { id, css } = source('bold');
    const plugin = eloPhosphorWoff2();
    plugin.buildStart();
    assert.equal(rules(plugin.transform.call({ environment: { mode: 'dev' } }, css, id)).size, rules(css).size);
});
