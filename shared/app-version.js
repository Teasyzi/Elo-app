// Regra compartilhada pela distribuição Android e pelas rotas autenticadas do Worker.
const positiveCode = code => {
    const value = typeof code === 'string' && /^\d+$/.test(code) ? Number(code) : code;
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
};

export function androidRelease(manifest) {
    const versionCode = positiveCode(manifest?.versionCode);
    if (manifest?.available !== true || !versionCode || typeof manifest.downloadUrl !== 'string') return null;
    let url;
    try { url = new URL(manifest.downloadUrl); } catch (_) { return null; }
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return {
        available: true,
        versionCode,
        versionName: typeof manifest.versionName === 'string' ? manifest.versionName : '',
        minimumVersionCode: Math.min(positiveCode(manifest.minimumVersionCode), versionCode),
        downloadUrl: url.href,
        sha256: typeof manifest.sha256 === 'string' ? manifest.sha256 : '',
        changes: Array.isArray(manifest.changes) ? manifest.changes.filter(value => typeof value === 'string').slice(0, 1) : []
    };
}

export function androidUpdate({ installed, manifest, cached }) {
    const version = positiveCode(installed);
    const online = androidRelease(manifest);
    // Um manifesto válido pode reduzir a mínima. Uma resposta ausente ou malformada
    // conserva a última exigência. O estado remoto pode suspender a distribuição explicitamente.
    const release = manifest?.available === false ? null : online ?? androidRelease(cached);
    if (!version || !release || release.versionCode <= version) return { mode: 'none', required: null, release: null };
    if (version < release.minimumVersionCode) return { mode: 'required', required: release, release };
    return { mode: online ? 'optional' : 'none', required: null, release: online };
}

export function needsAndroidUpdate({ minimum, origin, app }) {
    const minimumCode = positiveCode(minimum);
    return minimumCode > 0 && (origin === 'https://localhost' || app?.p === 'android')
        && (app?.p !== 'android' || positiveCode(app.v) < minimumCode);
}
