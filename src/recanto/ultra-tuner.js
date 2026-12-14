// Intervalos dos quadros efetivamente desenhados, em milissegundos.
export const ULTRA_STEPS = [
    { resolution: 1, samples: 4, aoScale: 1, shadowSize: 4096 },
    { resolution: 0.85, samples: 4, aoScale: 1, shadowSize: 4096 },
    { resolution: 0.85, samples: 4, aoScale: 0.5, shadowSize: 2048 },
    { resolution: 0.7, samples: 2, aoScale: 0, shadowSize: 2048 }
];

export function createUltraTuner() {
    let step = 0, average = 0, bad = 0, headroom = 0, good = 0, retry = true;
    const resetTiming = () => { average = bad = headroom = good = 0; };
    const change = next => {
        step = next;
        resetTiming();
        return step;
    };
    return {
        get step() { return step; },
        get stable() { return good >= 5000; },
        resetTiming,
        lower() { return change(Math.min(step + 1, ULTRA_STEPS.length)); },
        frame(ms) {
            if (step === ULTRA_STEPS.length || !Number.isFinite(ms) || ms <= 0) return step;
            average = average ? average + (ms - average) * Math.min(1, ms / 450) : ms;
            const slow = average > (step === ULTRA_STEPS.length - 1 ? 33.6 : 1000 / 34);
            bad = slow ? bad + ms : 0;
            good = average <= 33.6 ? good + ms : 0;
            headroom = average < 19 ? headroom + ms : 0;
            if (bad >= (step === ULTRA_STEPS.length - 1 ? 6000 : 3000)) return change(step + 1);
            if (retry && step > 0 && headroom >= 30000) {
                retry = false;
                return change(step - 1);
            }
            return step;
        }
    };
}

export function integratedGraphics(rendererName) {
    return /(?:Intel|Radeon(?:\([^)]*\))?\s+(?:(?:Vega|[678]\d{2}M)\s+)?Graphics|\bVega\s*(?:[368]|Graphics)\b|Mali)/i.test(rendererName);
}
