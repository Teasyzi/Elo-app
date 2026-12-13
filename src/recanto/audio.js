// Recanto do Elo: sons e música, todos gerados no navegador (Web Audio), sem arquivos para baixar.
// - Efeitos curtos por ação (arar, plantar, regar, colher, vender, comer, pular, passos…).
// - Música ambiente generativa: caixinha de música sobre acordes suaves, mais calma à noite,
//   com passarinhos de dia e grilos à noite.
// Volumes e mudo ficam salvos no aparelho. O áudio só liga depois do primeiro toque (regra dos navegadores).

import { animalVoice } from './animal-voices.js';

const SETTINGS_KEY = 'elo_recanto_audio_v1';
const DEFAULTS = { music: 0.5, sfx: 0.8, muted: false };

export const readAudioSettings = () => {
    try {
        const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
        if (raw && typeof raw === 'object') {
            const clamp = v => Math.max(0, Math.min(1, Number(v)));
            return {
                music: Number.isFinite(Number(raw.music)) ? clamp(raw.music) : DEFAULTS.music,
                sfx: Number.isFinite(Number(raw.sfx)) ? clamp(raw.sfx) : DEFAULTS.sfx,
                muted: raw.muted === true
            };
        }
    } catch (_) {}
    return { ...DEFAULTS };
};
const writeAudioSettings = s => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (_) {} };

// Notas (MIDI → Hz).
const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);
// Progressões (graus em semitons a partir de Dó 4 = 60). Dia: C–Am–F–G. Noite: Am–F–C–Em.
const DAY_CHORDS = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]];
const NIGHT_CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [52, 55, 59]];
const PENTATONIC = [0, 2, 4, 7, 9]; // escala pentatônica maior (sempre consonante sobre os acordes)

export function createRecantoAudio() {
    const settings = readAudioSettings();
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuffer = null;
    let night = false, paused = false, disposed = false;
    let musicTimer = 0, nextBeat = 0, beat = 0, ambienceAt = 0;

    const applyVolumes = () => {
        if (!ctx) return;
        const t = ctx.currentTime;
        master.gain.setTargetAtTime(settings.muted ? 0 : 1, t, 0.05);
        sfxBus.gain.setTargetAtTime(settings.sfx * 0.9, t, 0.05);
        musicBus.gain.setTargetAtTime(settings.music * (night ? 0.32 : 0.4), t, 0.4);
    };

    const ensure = () => {
        if (ctx || !AC || disposed) return !!ctx;
        try {
            ctx = new AC();
        } catch (_) { return false; }
        master = ctx.createGain();
        // Compressor leve: nada de estouro quando vários sons tocam juntos.
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 4;
        master.connect(comp).connect(ctx.destination);
        sfxBus = ctx.createGain();
        musicBus = ctx.createGain();
        sfxBus.connect(master);
        musicBus.connect(master);
        noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        applyVolumes();
        return true;
    };

    // ---------- Blocos de som ----------
    const tone = (freq, { type = 'sine', at = 0, dur = 0.15, attack = 0.005, gain = 0.3, to = null, bus = sfxBus, detune = 0 } = {}) => {
        const t = ctx.currentTime + at;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
        osc.detune.value = detune;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(g).connect(bus);
        osc.start(t);
        osc.stop(t + dur + 0.05);
    };
    const noise = ({ at = 0, dur = 0.2, filter = 'lowpass', freq = 800, to = null, q = 1, gain = 0.3, attack = 0.005, bus = sfxBus } = {}) => {
        const t = ctx.currentTime + at;
        const src = ctx.createBufferSource();
        src.buffer = noiseBuffer;
        const f = ctx.createBiquadFilter();
        f.type = filter;
        f.frequency.setValueAtTime(freq, t);
        if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
        f.Q.value = q;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(gain, t + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f).connect(g).connect(bus);
        src.start(t, Math.random() * 0.5);
        src.stop(t + dur + 0.05);
    };
    const arp = (notes, { step = 0.07, type = 'triangle', gain = 0.22, dur = 0.28, at = 0 } = {}) =>
        notes.forEach((n, i) => tone(hz(n), { type, at: at + i * step, dur, gain }));

    const SFX = {
        till: () => {
            noise({ dur: 0.16, freq: 520, to: 180, gain: 0.5 });
            tone(110, { to: 55, dur: 0.16, gain: 0.45 });
            noise({ at: 0.05, dur: 0.12, filter: 'bandpass', freq: 1400, q: 0.8, gain: 0.12 });
        },
        plant: () => {
            tone(520, { to: 880, dur: 0.09, gain: 0.25 });
            noise({ at: 0.02, dur: 0.08, freq: 900, gain: 0.12 });
            tone(hz(79), { type: 'triangle', at: 0.08, dur: 0.18, gain: 0.1 });
        },
        water: () => {
            noise({ dur: 0.45, filter: 'bandpass', freq: 3200, to: 1100, q: 1.4, gain: 0.22, attack: 0.04 });
            for (let i = 0; i < 4; i++) tone(1100 + Math.random() * 900, { to: 1900 + Math.random() * 600, at: 0.05 + i * 0.07 + Math.random() * 0.03, dur: 0.06, gain: 0.08 });
        },
        refill: () => {
            for (let i = 0; i < 7; i++) tone(380 + i * 70 + Math.random() * 40, { to: 700 + i * 90, at: i * 0.055, dur: 0.07, gain: 0.12 });
            noise({ dur: 0.5, filter: 'bandpass', freq: 900, to: 1800, q: 2, gain: 0.08, attack: 0.05 });
        },
        harvest: () => {
            noise({ dur: 0.1, freq: 1200, to: 300, gain: 0.2 });
            arp([72, 76, 79, 84], { step: 0.06, gain: 0.2 });
            tone(hz(96), { at: 0.24, dur: 0.35, gain: 0.05 });
        },
        sell: () => {
            tone(hz(83), { type: 'square', dur: 0.09, gain: 0.07 });
            tone(hz(88), { type: 'square', at: 0.08, dur: 0.32, gain: 0.07 });
            arp([84, 88, 91, 96], { step: 0.045, at: 0.1, gain: 0.08, dur: 0.22, type: 'sine' });
        },
        coin: () => {
            tone(hz(88), { type: 'square', dur: 0.06, gain: 0.05 });
            tone(hz(93), { type: 'square', at: 0.05, dur: 0.16, gain: 0.05 });
        },
        buy: () => {
            tone(hz(84), { type: 'triangle', dur: 0.08, gain: 0.18 });
            tone(hz(91), { type: 'triangle', at: 0.07, dur: 0.18, gain: 0.18 });
            noise({ at: 0.02, dur: 0.06, freq: 2500, gain: 0.05 });
        },
        eat: () => {
            for (let i = 0; i < 3; i++) noise({ at: i * 0.13, dur: 0.08, filter: 'bandpass', freq: 700 + Math.random() * 500, q: 1.5, gain: 0.3 });
            arp([76, 81], { at: 0.42, step: 0.08, gain: 0.12, type: 'sine' });
        },
        jump: () => tone(260, { type: 'triangle', to: 620, dur: 0.16, gain: 0.16 }),
        land: () => { noise({ dur: 0.1, freq: 380, to: 120, gain: 0.22 }); tone(90, { to: 60, dur: 0.08, gain: 0.18 }); },
        step: () => noise({ dur: 0.05, filter: 'bandpass', freq: 500 + Math.random() * 300, q: 0.9, gain: 0.05 }),
        select: () => tone(1250, { type: 'triangle', dur: 0.04, gain: 0.08 }),
        open: () => arp([72, 79], { step: 0.05, gain: 0.1, dur: 0.15, type: 'sine' }),
        close: () => arp([79, 72], { step: 0.05, gain: 0.08, dur: 0.12, type: 'sine' }),
        error: () => { tone(196, { type: 'square', dur: 0.08, gain: 0.05 }); tone(165, { type: 'square', at: 0.09, dur: 0.12, gain: 0.05 }); },
        orderDone: () => {
            arp([72, 76, 79], { step: 0.08, gain: 0.16 });
            [84, 88, 91].forEach(n => tone(hz(n), { type: 'triangle', at: 0.26, dur: 0.7, gain: 0.1, attack: 0.02 }));
            tone(hz(103), { at: 0.3, dur: 0.6, gain: 0.03 });
        },
        claim: () => {
            arp([79, 84, 88, 91, 96], { step: 0.05, gain: 0.13, type: 'sine' });
            for (let i = 0; i < 5; i++) tone(hz(88 + (i % 2) * 5), { type: 'square', at: 0.28 + i * 0.07, dur: 0.07, gain: 0.035 });
        },
        // Sino da torre de Akai Ville (bloco E3): duas batidas graves com harmônicos.
        bell: () => {
            [0, 1.1].forEach(at => {
                tone(hz(55), { type: 'sine', at, dur: 2.2, gain: 0.14, attack: 0.004 });
                tone(hz(67), { type: 'sine', at, dur: 1.6, gain: 0.06, attack: 0.004 });
                tone(hz(74), { type: 'triangle', at, dur: 0.9, gain: 0.03, attack: 0.004 });
            });
        },
        portal: () => {
            tone(hz(60), { type: 'sine', to: hz(84), dur: 0.7, gain: 0.12, attack: 0.1 });
            noise({ dur: 0.7, filter: 'bandpass', freq: 600, to: 4000, q: 3, gain: 0.08, attack: 0.2 });
        }
    };

    // ---------- Música ambiente ----------
    const BEAT = () => (night ? 0.62 : 0.42); // segundos por colcheia
    const musicNote = (midi, at, { gain = 0.11, dur = 1.1 } = {}) => {
        // "Caixinha de música": seno + harmônico curto.
        tone(hz(midi), { at, dur, gain, attack: 0.008, bus: musicBus });
        tone(hz(midi + 12), { at, dur: dur * 0.35, gain: gain * 0.25, attack: 0.005, bus: musicBus, type: 'triangle' });
    };
    const pad = (chord, at, len) => {
        chord.forEach((n, i) => {
            const t = ctx.currentTime + at;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const f = ctx.createBiquadFilter();
            osc.type = 'triangle';
            osc.frequency.value = hz(n - 12);
            osc.detune.value = (i - 1) * 6;
            f.type = 'lowpass';
            f.frequency.value = night ? 700 : 1100;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(0.035, t + len * 0.35);
            g.gain.linearRampToValueAtTime(0.0001, t + len);
            osc.connect(f).connect(g).connect(musicBus);
            osc.start(t);
            osc.stop(t + len + 0.1);
        });
    };
    const bird = at => {
        const base = 2200 + Math.random() * 1400;
        const n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) tone(base, { to: base * (1.2 + Math.random() * 0.4), at: at + i * 0.11, dur: 0.07, gain: 0.025, bus: musicBus });
    };
    const cricket = at => {
        for (let i = 0; i < 6; i++) tone(4300 + Math.random() * 200, { at: at + i * 0.045, dur: 0.03, gain: 0.012, bus: musicBus, type: 'triangle' });
    };

    const scheduleMusic = () => {
        if (!ctx || paused || ctx.state !== 'running') return;
        const horizon = ctx.currentTime + 0.6;
        if (nextBeat < ctx.currentTime) nextBeat = ctx.currentTime + 0.1;
        while (nextBeat < horizon) {
            const at = nextBeat - ctx.currentTime;
            const chords = night ? NIGHT_CHORDS : DAY_CHORDS;
            const bar = Math.floor(beat / 8) % chords.length;
            const chord = chords[bar];
            const step = beat % 8;
            if (step === 0) pad(chord, at, BEAT() * 8);
            // Melodia esparsa: notas da escala pentatônica, mais nos tempos fortes.
            const chance = night ? (step % 4 === 0 ? 0.55 : 0.12) : (step % 2 === 0 ? 0.6 : 0.22);
            if (Math.random() < chance) {
                const root = chord[0] + (night ? 12 : 12);
                const deg = Math.random() < 0.45 ? chord[Math.floor(Math.random() * 3)] - chord[0] : PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
                musicNote(root + deg, at, { gain: night ? 0.075 : 0.09, dur: night ? 1.6 : 1.1 });
            }
            if (step === 0 && bar % 2 === 0) musicNote(chord[0], at, { gain: 0.07, dur: 1.8 }); // baixo
            nextBeat += BEAT();
            beat++;
        }
        // Ambiente: passarinhos de dia, grilos à noite.
        if (ctx.currentTime > ambienceAt) {
            if (night) { cricket(0.05); if (Math.random() < 0.5) cricket(0.4); ambienceAt = ctx.currentTime + 1.2 + Math.random() * 2.5; }
            else { bird(0.05); ambienceAt = ctx.currentTime + 3 + Math.random() * 6; }
        }
    };

    const startMusic = () => {
        if (musicTimer || !ctx) return;
        musicTimer = setInterval(scheduleMusic, 150);
    };

    // Último som de cada tipo: evita metralhadora de sons iguais (ex.: segurar a tecla).
    const lastPlayed = new Map();

    return {
        settings,
        // Chamado em todo toque/tecla dentro do jogo até o áudio estar rodando.
        unlock() {
            if (!ensure()) return;
            if (ctx.state === 'suspended' && !paused) ctx.resume().catch(() => {});
            startMusic();
        },
        get ready() { return !!ctx && ctx.state === 'running'; },
        play(name) {
            if (!ctx || ctx.state !== 'running' || settings.muted || !SFX[name]) return;
            const now = ctx.currentTime;
            if (now - (lastPlayed.get(name) || -1) < 0.045) return;
            lastPlayed.set(name, now);
            try { SFX[name](); } catch (_) {}
        },
        // Voz de um animal: cada um tem o seu tom; o volume vem da distância.
        animal(id, mood, options) {
            if (!ctx || ctx.state !== 'running' || settings.muted || paused) return;
            try { animalVoice(ctx, sfxBus, id, mood, options); } catch (_) {}
        },
        setNight(value) {
            if (value === night) return;
            night = value;
            applyVolumes();
        },
        // Pausa tudo (app em segundo plano, celular em pé).
        setPaused(value) {
            paused = value;
            if (!ctx) return;
            if (value) ctx.suspend().catch(() => {});
            else ctx.resume().catch(() => {});
        },
        setVolume(kind, value) {
            if (kind !== 'music' && kind !== 'sfx') return;
            settings[kind] = Math.max(0, Math.min(1, Number(value) || 0));
            if (settings[kind] > 0 && settings.muted) settings.muted = false;
            writeAudioSettings(settings);
            applyVolumes();
        },
        toggleMute() {
            settings.muted = !settings.muted;
            writeAudioSettings(settings);
            applyVolumes();
            return settings.muted;
        },
        dispose() {
            disposed = true;
            clearInterval(musicTimer);
            musicTimer = 0;
            if (ctx) ctx.close().catch(() => {});
            ctx = null;
        }
    };
}
