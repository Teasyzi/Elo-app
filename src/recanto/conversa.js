// Recanto do Elo · caixa de diálogo: a fala aparece letra por letra embaixo da cena, e as respostas num menu.
// Toque, Espaço, Enter ou E: termina de escrever e depois avança. 1 a 9 (ou setas e Enter) escolhem a resposta.
//   const box = createTalkBox(root, { sfx })
//   box.open({ name, sub, color, pitch }); await box.say('texto'); const i = await box.ask('texto', [{ label, icon, note, tone }], { card });
// Fechar no meio abandona a conversa: a promessa da fala atual nunca se resolve, e quem chamou para ali.

const SPEED = 46; // letras por segundo
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createTalkBox(root, { sfx }) {
    root.insertAdjacentHTML('beforeend', '<div class="conversa is-hidden" data-recanto="conversa"></div>');
    const el = root.querySelector('[data-recanto="conversa"]'), calm = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let who = null, text = '', shown = 0, timer = 0, answers = null, mark = 0, done = null, wrote = null;
    const $ = sel => el.querySelector(sel);

    const write = () => {
        const line = $('.conversa-fala');
        if (line) line.innerHTML = `${esc(text.slice(0, shown))}<i>${esc(text.slice(shown))}</i>`; // o resto já ocupa o lugar, invisível: a linha não pula
    };
    const finish = () => {
        clearInterval(timer); timer = 0; shown = text.length; write();
        $('.conversa-caixa')?.classList.add('is-pronta');
        const then = wrote; wrote = null; then?.();
    };
    const type = (next, narrator) => {
        clearInterval(timer); timer = 0; text = next; shown = calm?.matches ? text.length : 0;
        const box = $('.conversa-caixa');
        box.classList.remove('is-pronta'); box.classList.toggle('is-aviso', !!narrator);
        $('.conversa-leitor').textContent = text; write();
        if (shown) { finish(); return; }
        let last = performance.now(), due = 0, letters = 0;
        timer = setInterval(() => {
            if (!el.isConnected) { clearInterval(timer); return; }
            const now = performance.now(); due += (now - last) / 1000 * SPEED; last = now;
            while (due >= 1 && shown < text.length) {
                const c = text[shown++]; due -= /[.,!?…:]/.test(c) && text[shown] === ' ' ? 9 : 1; // respira na pontuação
                if (!narrator && /[\p{L}\d]/u.test(c) && letters++ % 3 === 0) sfx('fala', { pitch: who.pitch * (0.94 + (c.codePointAt(0) % 7) * 0.02) });
            }
            if (shown >= text.length) finish(); else write();
        }, 25);
    };
    const paint = () => [...el.querySelectorAll('.conversa-menu button')].forEach((b, i) => { b.classList.toggle('is-marcada', i === mark); if (i === mark) b.focus({ preventScroll: true }); });
    const menu = list => {
        answers = list;
        $('.conversa-menu').innerHTML = (list || []).map((a, i) => `<button class="${a.tone ? `is-${a.tone}` : ''}" data-click="recantoTalkPick(${i})">${a.icon ? `<span class="e">${a.icon}</span>` : ''}<span>${esc(a.label)}${a.note ? `<small>${esc(a.note)}</small>` : ''}</span></button>`).join('');
        if (list) { mark = 0; paint(); }
    };
    const card = html => { const c = $('.conversa-cartao'); c.innerHTML = html; c.hidden = !html; };

    const api = {
        el,
        get on() { return !!who; },
        open(person) {
            who = person;
            el.style.setProperty('--cor', person.color);
            el.innerHTML = `<div class="conversa-menu" role="group" aria-label="Respostas"></div>
                <section class="conversa-caixa" role="dialog" aria-label="Conversa com ${esc(person.name)}" tabindex="-1" data-click="recantoTalkNext()">
                    <header><b>${esc(person.name)}</b><small>${esc(person.sub)}</small><span class="conversa-coracoes" role="img"></span></header>
                    <button class="conversa-x" data-click="recantoTalkClose()" aria-label="Encerrar a conversa"><i class="ph-bold ph-x"></i></button>
                    <p class="conversa-fala" aria-hidden="true"></p><p class="conversa-leitor" aria-live="polite"></p>
                    <div class="conversa-cartao" hidden></div>
                    <span class="conversa-mais" aria-hidden="true"><i class="ph-fill ph-caret-down"></i></span>
                </section>`;
            el.classList.remove('is-hidden'); root.classList.add('is-talking');
            $('.conversa-caixa').focus({ preventScroll: true });
        },
        // Corações: de 0 a 5, em quartos. pulse: acabou de subir.
        hearts(n, pulse = false) {
            const h = $('.conversa-coracoes'); if (!h) return;
            h.innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="ph-fill ph-heart" style="--cheio:${Math.round(Math.max(0, Math.min(1, n - i)) * 100)}%"></i>`).join('');
            h.setAttribute('aria-label', `Amizade: ${String(n).replace('.', ',')} de 5 corações`);
            if (pulse) { h.classList.remove('is-pulso'); void h.offsetWidth; h.classList.add('is-pulso'); }
        },
        say: (line, { card: html = '', narrator = false } = {}) => new Promise(resolve => { menu(null); card(html); wrote = null; done = resolve; type(line, narrator); }),
        ask: (line, list, { card: html = '' } = {}) => new Promise(resolve => { menu(null); card(html); done = null; wrote = () => { done = resolve; menu(list); }; type(line); }),
        next() {
            if (!who) return;
            if (timer) { finish(); return; }
            if (answers || !done) return;
            const go = done; done = null; sfx('select'); go();
        },
        pick(i) {
            if (!answers?.[i] || !done) return;
            const go = done; done = null; answers = null; sfx('select'); go(i);
        },
        // Teclado enquanto a conversa está aberta. true = a tecla era daqui.
        key(code, repeat = false) {
            if (!who) return false;
            const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code), step = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[code];
            if (digit) api.pick(Number(digit[1]) - 1);
            else if (step) { if (answers) { mark = (mark + step + answers.length) % answers.length; paint(); } }
            else if (['Space', 'Enter', 'NumpadEnter', 'KeyE'].includes(code)) {
                const at = [...el.querySelectorAll('.conversa-menu button')].indexOf(document.activeElement); // chegou nela com Tab
                if (repeat) return true;
                if (answers) api.pick(at >= 0 ? at : mark); else api.next();
            }
            else return false;
            return true;
        },
        close() { clearInterval(timer); timer = 0; who = null; answers = null; done = null; wrote = null; el.classList.add('is-hidden'); root.classList.remove('is-talking'); el.innerHTML = ''; }
    };
    return api;
}
