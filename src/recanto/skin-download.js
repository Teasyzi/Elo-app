// Só a peça selecionada entra no cache. Duas versões com bytes iguais reutilizam
// a mesma entrada, inclusive quando a revisão do catálogo muda.
const manifest = typeof __ELO_SKINS__ === 'undefined' ? null : __ELO_SKINS__;
const CACHE = 'elo-skins-v1';

async function valid(bytes, expected, remote) {
    if (bytes.byteLength < 20) return false;
    const view = new DataView(bytes);
    if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.byteLength) return false;
    if (!globalThis.crypto?.subtle) return !remote; // HTTP na rede local de desenvolvimento
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), v => v.toString(16).padStart(2, '0')).join('') === expected;
}

export async function skinBytes(name, local, config = manifest) {
    const hash = config?.hashes[name];
    if (!hash || !/^skin-[a-z0-9-]+\.glb$/.test(name)) throw new Error('Skin fora do catálogo.');
    const key = new URL('recanto/skin-cache/' + hash, document.baseURI).href;
    let storage;
    try {
        storage = await caches.open(CACHE);
        const hit = await storage.match(key);
        if (hit) {
            const bytes = await hit.arrayBuffer();
            if (await valid(bytes, hash, config.remote)) return bytes;
            await storage.delete(key);
        }
    } catch { /* Modo privado ou sem espaço. A prévia ainda funciona na sessão. */ }

    const url = config.remote ? config.remote + name : local + '?v=' + hash;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
        const res = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
        if (!res.ok) throw new Error('Skin indisponível (' + res.status + ')');
        const bytes = await res.arrayBuffer();
        if (!await valid(bytes, hash, config.remote)) throw new Error('O arquivo da skin veio incompleto ou mudou.');
        try { await storage?.put(key, new Response(bytes, { headers: { 'Content-Type': 'model/gltf-binary' } })); }
        catch { /* O cache do navegador pode estar cheio. */ }
        return bytes;
    } finally { clearTimeout(timer); }
}
