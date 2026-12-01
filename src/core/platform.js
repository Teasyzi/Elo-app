// Plataforma em execução (web, PWA ou APK Capacitor).
// Extraído de src/app.js na Etapa 4 (divisão por domínio). Funções chamadas pelo HTML ficam em window.*.

export const isNativeApp = !!window.Capacitor?.isNativePlatform?.();
export const nativePlatform = isNativeApp ? (window.Capacitor.getPlatform?.() || 'native') : 'web';
window.eloRuntime = { isNativeApp, platform: nativePlatform, isPWA: !isNativeApp && (window.matchMedia?.('(display-mode: standalone)')?.matches || navigator.standalone === true) };
