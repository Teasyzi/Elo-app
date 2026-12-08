// Áudio no padrão WhatsApp (V37 · Etapa 5, design):
// - segurar o microfone grava; soltar envia;
// - arrastar para a esquerda cancela; arrastar para cima trava (continua gravando com Lixeira/Enviar);
// - um toque rápido funciona como antes: começa a gravar e mostra Lixeira/Enviar.
// Usa eventos de toque/mouse na janela, porque a linha do microfone some enquanto grava.

import { S } from '../core/state.js';

const CANCEL_DX = 90, LOCK_DY = 70, TAP_MS = 380;
let hold = null; // { x, y, t, started, done }
let ignoreClickUntil = 0;

const panel = () => document.getElementById('chat-recording-panel');
const setHoldingUI = on => {
    panel()?.classList.toggle('is-holding', on);
    document.getElementById('elo-rec-hold-mic')?.remove();
    if (!on) return;
    const mic = document.createElement('div');
    mic.id = 'elo-rec-hold-mic';
    mic.className = 'elo-rec-hold-mic';
    mic.innerHTML = '<span class="elo-rec-lock"><i class="ph-bold ph-lock-simple"></i><i class="ph-bold ph-caret-up"></i></span><span class="elo-rec-hold-btn"><i class="ph-fill ph-microphone"></i></span>';
    document.body.appendChild(mic);
};
const point = e => (e.touches?.[0] || e.changedTouches?.[0] || e);
const recording = () => S.nativeChatAudioRecording || (!!S.chatAudioRecorder && S.chatAudioRecorder.state === 'recording');

const end = (action) => {
    if (!hold) return;
    const h = hold; hold = null;
    window.removeEventListener('touchmove', onMove); window.removeEventListener('mousemove', onMove);
    window.removeEventListener('touchend', onUp); window.removeEventListener('mouseup', onUp); window.removeEventListener('touchcancel', onUp);
    setHoldingUI(false);
    const hint = panel()?.querySelector('.elo-rec-slide'); if (hint) hint.style.transform = '';
    if (action === 'cancel') { window.cancelChatAudioRecording?.(); try { navigator.vibrate?.(30); } catch (_) {} }
    else if (action === 'send') window.finishChatAudioRecording?.();
    // 'lock' e 'tap': continua gravando com Lixeira/Enviar na tela.
    ignoreClickUntil = Date.now() + 500;
    // Soltou/cancelou antes de o microfone abrir: aplica quando a gravação começar.
    if (!h.started) h.after = action;
};
const onMove = e => {
    if (!hold) return;
    const p = point(e);
    const dx = p.clientX - hold.x, dy = p.clientY - hold.y;
    const hint = panel()?.querySelector('.elo-rec-slide');
    if (hint) hint.style.transform = `translateX(${Math.min(0, dx)}px)`;
    const big = document.querySelector('#elo-rec-hold-mic .elo-rec-hold-btn');
    if (big) big.style.transform = `translate(${Math.min(0, Math.max(-CANCEL_DX, dx))}px, ${Math.min(0, Math.max(-LOCK_DY, dy))}px)`;
    if (dx < -CANCEL_DX) end('cancel');
    else if (dy < -LOCK_DY) { end('lock'); try { navigator.vibrate?.(15); } catch (_) {} }
};
const onUp = () => {
    if (!hold) return;
    end(Date.now() - hold.t < TAP_MS ? 'tap' : 'send');
};
const onDown = async e => {
    if (e.button > 0 || hold || recording()) return;
    ignoreClickUntil = Date.now() + 800;
    e.preventDefault();
    const p = point(e);
    hold = { x: p.clientX, y: p.clientY, t: Date.now(), started: false };
    const h = hold;
    window.addEventListener('touchmove', onMove, { passive: true }); window.addEventListener('mousemove', onMove);
    window.addEventListener('touchend', onUp); window.addEventListener('mouseup', onUp); window.addEventListener('touchcancel', onUp);
    try { navigator.vibrate?.(12); } catch (_) {}
    await window.startChatAudioRecording?.();
    h.started = true;
    if (!recording()) { if (hold === h) end('fail'); return; }
    if (hold === h) setHoldingUI(true);
    else if (h.after === 'send') window.finishChatAudioRecording?.();
    else if (h.after === 'cancel') window.cancelChatAudioRecording?.();
};

export const bindHoldToRecord = () => {
    const mic = document.getElementById('chat-mic-action');
    if (!mic || mic.dataset.holdBound === '1') return;
    mic.dataset.holdBound = '1';
    mic.addEventListener('touchstart', onDown, { passive: false });
    mic.addEventListener('mousedown', onDown);
    // Teclado (Enter/Espaço): toque simples, como antes.
    mic.addEventListener('click', () => { if (Date.now() > ignoreClickUntil && !hold && !recording()) window.startChatAudioRecording?.(); });
};
