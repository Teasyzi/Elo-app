// A panela do fogão: dois toques na hora certa. Só a conta do tempo; a tela fica em stove.js.
export const PAN_MS = 8000;
export const PAN_ZONES = [[36, 50], [70, 82]]; // onde vale cada toque, em % do tempo: virar e tirar do fogo
const SLACK = 1;                                // quanto a marca perdoa de cada lado

export const newPan = () => ({ ms: 0, step: 0, marks: ['', ''], done: false, good: false });
export const panAt = ms => Math.min(100, ms / PAN_MS * 100);
const mark = (pan, what) => {
    pan.marks[pan.step++] = what === 'hit' ? 'hit' : 'miss';
    pan.done = pan.step >= PAN_ZONES.length;
    pan.good = pan.marks.every(m => m === 'hit');
    return what;
};
// O tempo passa. Devolve 'late' quando a agulha passa de uma marca sem ninguém tocar.
export const stepPan = (pan, ms) => {
    if (pan.done) return '';
    pan.ms += ms;
    return panAt(pan.ms) > PAN_ZONES[pan.step][1] + SLACK ? mark(pan, 'late') : '';
};
// A pessoa tocou: 'hit' no ponto, 'early' cedo demais.
export const tapPan = pan => (pan.done ? '' : mark(pan, panAt(pan.ms) >= PAN_ZONES[pan.step][0] - SLACK ? 'hit' : 'early'));

// Quanto a comida já dourou e quanto escureceu, de 0 a 1.
const part = v => Math.max(0, Math.min(1, v));
export const panHeat = ms => ({ golden: part((panAt(ms) - 12) / 52), dark: part((panAt(ms) - 82) / 18) * 0.55 });
