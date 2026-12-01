# Hotfixes V36.11 – V36.12 (aposentados na Etapa 4)

Estes arquivos rodavam por cima do `app.js` com monkey-patch em `window.*`, `MutationObserver` e `setInterval`.
Na Etapa 4 o comportamento foi incorporado ao código-fonte e eles saíram do runtime:

| Arquivo antigo | Onde está agora |
|---|---|
| `v36-11.js` (ADM/Sandbox) | `src/admin/admin.js` |
| `v36-11.js` (sincronização de aparência) | `src/themes/appearance-sync.js` |
| `v36-11.js` (perfil mobile, fluidez) | `src/ui/fluidity.js` + `openProfileModal`/`switchTab`/`updateCharacterPreview` no `src/app.js` |
| `app-fluidity-core-v36-11-14.js` (temas padrão, chat incremental, toasts desligados) | catálogo de temas no `src/app.js`, `src/chat/incremental-render.js`, `showToast` no `src/app.js` |
| `-16` (Studio de Temas V2), `-17` (Testar/Comprar), `-20` (escolha de tema), `-12-theme-exit` (sair da prévia) | Studio V2 no `src/app.js` (`openThemeStudioV2`) |
| `-18`, `-19` (contraste do Museu) e todo o CSS injetado | `src/styles/runtime.css` |
| `-22` (reaplicar tema salvo) | `applyEloTheme()` no login + `pageshow`/`visibilitychange` no `src/app.js` |
| `-27` (Celestial suspenso) | `ELO_DISABLED_THEMES` no `src/app.js` |
| `-12-login-stability` (login Google no APK) | `src/core/auth-recovery.js` (`nativeGoogleLogin`) |
| `-12-session-restore` (recuperar vínculo) | `src/core/auth-recovery.js` (`recoverAuthenticatedSession`) |
| `app-fluidity.js` (agregador + carregador Android) | `src/runtime.js` + `src/android/index.js` |

A gravidade do buraco negro do tema Celestial (V7, V9, V10, V11 e "clássica") e o código original
de `reactCelestialBlackHole` do `app.js` (`app-celestial-black-hole.js`) ficam só aqui. O Celestial
está suspenso desde a V36.11.27, então esse código não rodava.
