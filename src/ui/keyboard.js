// Teclado virtual em todo o app (V37).
// No iPhone (Safari/PWA) o teclado abre POR CIMA da página: a tela "de layout" não encolhe,
// só a parte visível (visualViewport). Janelas presas embaixo (bottom sheets) e a fazenda
// ficavam atrás do teclado. Aqui medimos a parte visível e publicamos em variáveis CSS:
//   --elo-kb-top  → onde começa a área visível (px, relativo à tela de layout)
//   --elo-kb-h    → altura da área visível (px)
//   --elo-kb      → quanto o teclado cobre (px)
// e a classe body.elo-kb-open enquanto o teclado cobre um pedaço relevante.
// No Android a tela já encolhe sozinha (o teclado não "cobre"), então nada muda por lá.
// O chat tem o próprio ajuste (src/chat/render.js) e não depende disto.

const MIN_KB = 80; // px: abaixo disso é barra de endereço/arredondamento, não teclado
const root = document.documentElement;
let raf = 0, last = { top: -1, h: -1, kb: -1 };

const isTyping = el => !!el && (el.tagName === 'TEXTAREA' || el.isContentEditable ||
    (el.tagName === 'INPUT' && !/^(button|checkbox|color|file|hidden|image|radio|range|reset|submit)$/i.test(el.type || '')));

const measure = () => {
    raf = 0;
    const vv = window.visualViewport;
    if (!vv) return;
    const h = Math.round(vv.height);
    const top = Math.round(vv.offsetTop);
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    if (Math.abs(h - last.h) > 1) root.style.setProperty('--elo-kb-h', `${h}px`);
    if (top !== last.top) root.style.setProperty('--elo-kb-top', `${top}px`);
    if (Math.abs(kb - last.kb) > 1) root.style.setProperty('--elo-kb', `${kb}px`);
    last = { top, h, kb };
    const open = kb > MIN_KB && isTyping(document.activeElement);
    if (document.body.classList.contains('elo-kb-open') !== open) document.body.classList.toggle('elo-kb-open', open);
    if (open) revealFocused();
};
const schedule = () => { if (!raf) raf = requestAnimationFrame(measure); };

// Se o campo focado ficou atrás do teclado, rola o recipiente dele até o campo aparecer.
let revealTimer = 0;
const revealFocused = () => {
    clearTimeout(revealTimer);
    revealTimer = setTimeout(() => {
        const el = document.activeElement;
        const vv = window.visualViewport;
        if (!isTyping(el) || !vv || el.closest('#chat-input, .elo-chat-composer')) return;
        const r = el.getBoundingClientRect();
        const visibleTop = vv.offsetTop, visibleBottom = vv.offsetTop + vv.height;
        if (r.top >= visibleTop + 8 && r.bottom <= visibleBottom - 8) return;
        try { el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }); } catch (_) { el.scrollIntoView(); }
    }, 120);
};

if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', schedule, { passive: true });
    window.visualViewport.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    document.addEventListener('focusin', e => { if (isTyping(e.target)) { schedule(); setTimeout(schedule, 350); } }, true);
    document.addEventListener('focusout', () => setTimeout(schedule, 60), true);
    schedule();
}

// Para testes no navegador (sem teclado de verdade): simula um teclado de N px.
window.eloSimulateKeyboard = px => {
    const n = Math.max(0, Number(px) || 0);
    const h = window.innerHeight - n;
    root.style.setProperty('--elo-kb-h', `${h}px`);
    root.style.setProperty('--elo-kb-top', '0px');
    root.style.setProperty('--elo-kb', `${n}px`);
    document.body.classList.toggle('elo-kb-open', n > MIN_KB);
    last = { top: 0, h, kb: n };
};
