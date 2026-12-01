// Recanto do Elo: tela cheia e celular deitado.
// Pedir tela cheia exige um toque/clique do usuário, então enterRecantoImmersive() é chamada
// direto do clique no card (antes de qualquer await). Travar em paisagem só funciona em tela
// cheia (Chrome/Android); onde não dá (iPhone, alguns WebViews), o jogo mostra "Gire o celular".

let entered = false;
let locked = false;

const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

export const isRecantoFullscreen = () => !!fullscreenElement();

const lockLandscape = async () => {
    try {
        if (screen.orientation?.lock) { await screen.orientation.lock('landscape'); locked = true; }
    } catch (_) { /* sem suporte ou sem tela cheia: o aviso "Gire o celular" cobre */ }
};

export const enterRecantoImmersive = () => {
    const el = document.documentElement;
    const request = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fullscreenElement() || !request) { lockLandscape(); return; }
    try {
        const result = request.call(el, { navigationUI: 'hide' });
        entered = true;
        if (result?.then) result.then(lockLandscape).catch(() => { entered = false; });
        else lockLandscape();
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
    if (locked) { try { screen.orientation.unlock(); } catch (_) {} locked = false; }
    if (entered && fullscreenElement()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    entered = false;
};
