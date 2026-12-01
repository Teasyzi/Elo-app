// Os módulos de distribuição Android só carregam depois que o Firebase Auth entregou um usuário
// (ou o app já está visível). Antes ficava no agregador app-fluidity.js.
export function startAndroidSidecars() {
    let attempts = 0;
    const timer = setInterval(() => {
        attempts++;
        const appVisible = !document.getElementById('main-content')?.classList.contains('hidden');
        if (window.currentUser?.uid || appVisible) {
            clearInterval(timer);
            import('./android-rc2-guard.js').catch(error => console.warn('[Elo] Android guard indisponível:', error));
            import('./android-distribution-v36-12.js').catch(error => console.warn('[Elo] Distribuição Android indisponível:', error));
            return;
        }
        if (attempts >= 120) clearInterval(timer);
    }, 500);
}
