// Recanto do Elo: tela cheia e celular deitado.
// Pedir tela cheia exige um toque/clique do usuário, então enterRecantoImmersive() é chamada
// direto do clique no card (antes de qualquer await). Travar em paisagem só funciona em tela
// cheia (Chrome/Android); onde não dá (iPhone, alguns WebViews), o jogo mostra "Gire o celular".

let entered = false;
let locked = false;

const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

export const isRecantoFullscreen = () => !!fullscreenElement();

// Na tela cheia o navegador usa o Esc para sair dela. Com a trava de teclado (Chrome e Edge) o Esc chega ao jogo e
// só fecha a tela aberta (game.js); quem sai da tela cheia é o F11. Na primeira vez o navegador pode pedir permissão,
// e segurar o Esc por 2 segundos sempre sai (regra dele). Sem suporte, o Esc continua saindo da tela cheia.
const holdEscape = () => { try { navigator.keyboard?.lock?.(['Escape'])?.catch?.(() => {}); } catch (_) {} };
const freeEscape = () => { try { navigator.keyboard?.unlock?.(); } catch (_) {} };

const lockLandscape = async () => {
    try {
        if (screen.orientation?.lock) { await screen.orientation.lock('landscape'); locked = true; }
    } catch (_) { /* sem suporte ou sem tela cheia: o aviso "Gire o celular" cobre */ }
};

export const enterRecantoImmersive = () => {
    const el = document.documentElement;
    const request = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fullscreenElement()) holdEscape();
    if (fullscreenElement() || !request) { lockLandscape(); return; }
    try {
        const result = request.call(el, { navigationUI: 'hide' });
        entered = true;
        const ready = () => { holdEscape(); return lockLandscape(); };
        if (result?.then) result.then(ready).catch(() => { entered = false; });
        else ready();
    } catch (_) { entered = false; }
};

export const toggleRecantoFullscreen = () => {
    if (fullscreenElement()) {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
        return;
    }
    enterRecantoImmersive();
};

export const exitRecantoImmersive = () => {
    freeEscape();
    if (locked) { try { screen.orientation.unlock(); } catch (_) {} locked = false; }
    if (entered && fullscreenElement()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    entered = false;
};
