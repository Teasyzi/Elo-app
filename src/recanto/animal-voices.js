// Vozes dos animais da fazenda, geradas na hora (Web Audio), sem arquivo para baixar.
// Cada voz é uma "garganta" (onda dente de serra com tom que sobe e desce) passando por "formantes", os filtros que dão o timbre da boca.
//   chicken: cacarejo curto, e o cacarejo comprido quando tem ovo ou fica feliz · cow: mugido · alpaca: "hummm" anasalado.
// Humores: idle (parado), happy (carinho ou comida), hungry (com fome), ready (tem produto para coletar), flee (pega-pega).

// points: [[quando 0..1, Hz]]; mouth: [[Hz fechado, Hz aberto, largura, volume]]; open: [[quando 0..1, abertura 0..1]]
const voice = (ctx, out, { at, dur, points, mouth, open = [[0, 0], [0.3, 1], [0.8, 1], [1, 0]], gain = 0.3, attack = 0.04, release = 0.35, breath = 0, shake = [0, 0], rough = [0, 0] }) => {
    const t0 = ctx.currentTime + at, end = t0 + dur;
    const body = ctx.createGain();
    body.gain.setValueAtTime(0.0001, t0);
    body.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    body.gain.setValueAtTime(gain, Math.max(t0 + attack, end - release));
    body.gain.exponentialRampToValueAtTime(0.0001, end);
    body.connect(out);
    const throat = ctx.createGain();
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    points.forEach(([k, f], i) => (i ? osc.frequency.linearRampToValueAtTime(f, t0 + dur * k) : osc.frequency.setValueAtTime(f, t0)));
    osc.connect(throat);
    const extra = [];
    const wobble = ([hz, depth], param) => {
        if (!depth) return;
        const lfo = ctx.createOscillator(), g = ctx.createGain();
        lfo.frequency.value = hz; g.gain.value = depth;
        lfo.connect(g).connect(param); extra.push(lfo);
    };
    wobble(shake, osc.detune);
    wobble(rough, throat.gain); // aspereza: a voz "raspa"
    if (breath) {
        const air = ctx.createBufferSource(), g = ctx.createGain(), n = Math.ceil(ctx.sampleRate * 0.5), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        air.buffer = buf; air.loop = true; g.gain.value = breath;
        air.connect(g).connect(throat); extra.push(air);
    }
    for (const [shut, wide, q, level] of mouth) {
        const f = ctx.createBiquadFilter(), g = ctx.createGain();
        f.type = 'bandpass'; f.Q.value = q; g.gain.value = level;
        open.forEach(([k, o], i) => { const hz = shut + (wide - shut) * o; if (i) f.frequency.linearRampToValueAtTime(hz, t0 + dur * k); else f.frequency.setValueAtTime(hz, t0); });
        throat.connect(f).connect(g).connect(body);
    }
    for (const node of [osc, ...extra]) { node.start(t0); node.stop(end + 0.05); }
    osc.onended = () => body.disconnect();
    return at + dur;
};

const BEAK = [[850, 1150, 4, 1], [2100, 2700, 6, 0.55], [3900, 4300, 7, 0.22]];
const cluck = (ctx, out, at, k, { dur = 0.085, gain = 0.5, top = 1 } = {}) =>
    voice(ctx, out, { at, dur, points: [[0, 430 * k * top], [0.25, 520 * k * top], [1, 300 * k]], mouth: BEAK, open: [[0, 0.2], [0.35, 1], [1, 0.1]], gain, attack: 0.008, release: dur * 0.6, breath: 0.12 });
const cackle = (ctx, out, at, k, gain) => {
    let t = at;
    for (let i = 0; i < 3; i++) { cluck(ctx, out, t, k, { gain: gain * 0.8 }); t += 0.15 + Math.random() * 0.04; }
    return voice(ctx, out, { at: t, dur: 0.46, points: [[0, 430 * k], [0.22, 820 * k], [0.6, 760 * k], [1, 480 * k]], mouth: BEAK, open: [[0, 0], [0.25, 1], [0.8, 0.8], [1, 0.1]], gain, attack: 0.03, release: 0.16, breath: 0.16, shake: [17, 45] });
};
const hen = (ctx, out, mood, k) => {
    if (mood === 'flee') { let t = 0; for (let i = 0; i < 3; i++) { cluck(ctx, out, t, k * 1.25, { dur: 0.1, gain: 0.6, top: 1.35 }); t += 0.11; } return; }
    if (mood === 'ready' || (mood === 'happy' && Math.random() < 0.6)) { cackle(ctx, out, 0, k, 0.55); return; }
    if (mood === 'hungry') { voice(ctx, out, { at: 0, dur: 0.7, points: [[0, 330 * k], [0.5, 400 * k], [1, 350 * k]], mouth: BEAK, gain: 0.34, release: 0.25, breath: 0.2, shake: [9, 60] }); return; }
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0, t = 0; i < n; i++) { cluck(ctx, out, t, k * (0.94 + Math.random() * 0.12), { gain: 0.42 }); t += 0.16 + Math.random() * 0.16; }
};
const MUZZLE = [[260, 560, 3.2, 1], [620, 980, 5, 0.6], [2100, 2400, 7, 0.14]];
const cow = (ctx, out, mood, k) => {
    const long = { idle: 1.5, happy: 1.05, hungry: 2.1, ready: 1.7 }[mood] || 1.5, up = mood === 'hungry' ? 1.22 : mood === 'happy' ? 1.1 : 1;
    // "mmm" de boca fechada que abre em "uuu" e cai no fim.
    voice(ctx, out, {
        at: 0, dur: long, points: [[0, 104 * k], [0.22, 122 * k * up], [0.62, 136 * k * up], [1, 92 * k]], mouth: MUZZLE, open: [[0, 0], [0.18, 0.05], [0.42, 1], [0.8, 0.75], [1, 0.15]],
        gain: 0.8, attack: 0.14, release: 0.4, breath: 0.05, shake: [5.2, 16], rough: [27, 0.12]
    });
};
const NOSE = [[290, 340, 3, 1], [880, 980, 7, 0.3], [2300, 2300, 8, 0.1]];
const alpaca = (ctx, out, mood, k) => {
    const hum = (at, dur, a, b, c) => voice(ctx, out, { at, dur, points: [[0, a * k], [0.45, b * k], [1, c * k]], mouth: NOSE, gain: 0.55, attack: 0.09, release: 0.28, breath: 0.07, shake: [6.5, 26] });
    if (mood === 'happy') { hum(0, 0.34, 285, 350, 320); hum(0.4, 0.55, 320, 400, 340); return; }
    if (mood === 'hungry') { hum(0, 1.15, 265, 390, 430); return; }
    hum(0, 0.85, 270, 320, 245);
};
const VOICES = { chicken: hen, cow, alpaca };

export const hasVoice = id => !!VOICES[id];
// pitch: voz de cada bicho (perto de 1). volume: 0 a 1, pela distância.
export const animalVoice = (ctx, bus, id, mood = 'idle', { pitch = 1, volume = 1 } = {}) => {
    if (!VOICES[id] || volume <= 0.01) return;
    const far = ctx.createBiquadFilter(), out = ctx.createGain();
    far.type = 'lowpass'; far.frequency.value = 1400 + 7600 * volume; // longe, o som chega mais abafado
    out.gain.value = volume * (id === 'chicken' ? 1.5 : 1);
    out.connect(far).connect(bus);
    VOICES[id](ctx, out, mood, pitch);
};
