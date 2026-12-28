// Recanto do Elo: níveis de qualidade gráfica. A escolha fica salva no aparelho (localStorage),
// não na conta. "Automático" mede o desempenho na primeira abertura e baixa um nível se o jogo travar.

const STORAGE_KEY = 'elo_recanto_quality_v1';

export const QUALITY_PRESETS = {
    low: {
        id: 'low', label: 'Baixo', resolution: 0.7, maxPixelRatio: 1, antialias: false,
        shadows: 'blob', shadowMapSize: 0, fps: 30, effects: 0, grass: 60
    },
    medium: {
        id: 'medium', label: 'Médio', resolution: 1, maxPixelRatio: 1, antialias: true,
        shadows: 'characters', shadowMapSize: 1024, fps: 30, effects: 1, grass: 150
    },
    high: {
        id: 'high', label: 'Alto', resolution: 1, maxPixelRatio: 2, antialias: true,
        shadows: 'all', shadowMapSize: 2048, fps: 60, effects: 2, grass: 320
    },
    // Só por escolha (o Automático para no Alto): pós-processamento, sombra 4096 cobrindo mais chão,
    // mais grama e tom de cor cinematográfico. Pensado para computador e celular topo de linha.
    ultra: {
        id: 'ultra', label: 'Ultra', resolution: 1, maxPixelRatio: 2, antialias: false,
        shadows: 'all', shadowMapSize: 4096, shadowSpan: 14, fps: 60, effects: 3, grass: 540, post: true
    }
};
export const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];

export function parseQualitySetting(saved) {
    const valid = id => Object.hasOwn(QUALITY_PRESETS, id);
    return {
        pref: saved?.pref === 'auto' || valid(saved?.pref) ? saved.pref : 'auto',
        resolved: valid(saved?.resolved) ? saved.resolved : null,
        clothingMotionHigh: saved?.clothingMotionHigh !== false,
        showFps: saved?.showFps === true,
        trying: saved?.trying === 'ultra' ? 'ultra' : null,
        ultraOk: saved?.ultraOk !== false
    };
}

export function recoverQualitySetting(setting) {
    return setting.trying === 'ultra' || (setting.pref === 'ultra' && !setting.ultraOk)
        ? { ...setting, pref: 'high', resolved: 'high', trying: null, ultraOk: false }
        : setting;
}

export function readQualitySetting() {
    try { return parseQualitySetting(JSON.parse(localStorage.getItem(STORAGE_KEY))); }
    catch (_) { return parseQualitySetting(null); }
}

export const saveQualitySetting = setting => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...setting, savedAt: Date.now() })); } catch (_) {}
};

// Converte a média de intervalo entre quadros (sem limite de FPS) num nível (nunca Ultra).
export const qualityFromFrameTime = avgMs => (avgMs <= 20 ? 'high' : avgMs <= 40 ? 'medium' : 'low');

export const lowerQuality = id => QUALITY_ORDER[Math.max(0, QUALITY_ORDER.indexOf(id) - 1)];

export const pixelRatioFor = preset => {
    const dpr = Math.max(1, Number(window.devicePixelRatio) || 1);
    return Math.min(dpr, preset.maxPixelRatio) * preset.resolution;
};
