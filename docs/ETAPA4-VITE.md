# Etapa 4 · Vite e módulos

Branch: `feat/etapa4-vite` (a partir de `feat/etapa3-rules`). Refatoração sem mudança de comportamento.

## Fase 1 · Build com Vite (feita)

### Estrutura

| Antes (raiz) | Agora |
|---|---|
| `app.js`, `v36-11.js` | `src/app.js`, `src/v36-11.js` |
| `app-fluidity*.js` (agregador + 11 hotfixes) | `src/fluidity/` |
| `android-rc2-guard.js`, `android-distribution-v36-12.js` | `src/android/` |
| `elo-content-v37.js` | `src/content/elo-content-v37.js` |
| `elo-economy-v37.js` | `shared/elo-economy-v37.js` (o Worker importa `../../shared/elo-economy-v37.js`) |
| `tailwind-input.css` → `tailwind.css` gerado | `src/styles/tailwind.css` (processado pelo `@tailwindcss/vite`) |
| `styles.css` | `src/styles/styles.css` |
| `sw.js` com lista fixa | `src/sw.js` (template; o build gera `sw.js` com os arquivos com hash) |
| `manifest.json`, `404.html`, `icons/` | `public/` |
| `android-version.json` | **continua na raiz** (os APKs instalados leem `raw.githubusercontent.com/Teasyzi/Elo-app/main/android-version.json`); o build copia para `dist/` e `www/` |

`index.html` carrega só `src/main.js`, que importa, nesta ordem: Tailwind → `styles.css` → ícones Phosphor → `app.js` → `v36-11.js` → `fluidity/app-fluidity.js`. É a mesma ordem dos três `<script type="module">` antigos.

### O que mudou por baixo

- **Firebase SDK 10.8.0 via npm** (mesma versão do CDN). Todos os imports, inclusive os `import()` dinâmicos dos hotfixes e da distribuição Android, usam `firebase/*`, então há uma única instância do SDK. O `package.json` tem um `overrides` porque o `@capacitor-firebase/authentication` pede o Firebase 12 como peer opcional (o app usa o plugin só pelo `window.Capacitor.Plugins`).
- O Firebase vai num chunk próprio (`assets/firebase-*.js`), que muda pouco entre deploys.
- **Ícones Phosphor 2.1.2 locais** (pesos regular, bold e fill; o app só usa `ph-bold` e `ph-fill`). O plugin `eloPhosphorWoff2` deixa só as fontes `.woff2` no bundle.
- O Service Worker (`sw.js`) **continua** usando `importScripts` do Firebase compat no gstatic. É um contexto separado e não precisa do bundle.
- O cache do SW agora se chama `elo-v<versão>-<hash>`. Cada deploy com arquivos novos gera um `sw.js` diferente, e o banner de atualização aparece.
- No `npm run dev`, `/sw.js` é um SW que se desregistra (o SW real faria cache dos módulos do Vite).
- O CSS gerado tem exatamente as mesmas classes do `tailwind.css` antigo (comparado na migração).

### Comandos

- `npm run dev`: servidor de desenvolvimento (porta 5173).
- `npm run build`: gera `dist/` (GitHub Pages).
- `npm run preview`: serve o `dist/` (porta 4173).
- `npm run prepare:android:web`: gera `www/` com `vite build --mode android`. A versão do APK vem do `android/app/build.gradle`: o build injeta `window.__ELO_BUILD_INFO__` no `index.html` e o `ANDROID_RELEASE` na distribuição Android. O `gerar-apk.ps1` não mudou.
- `npm test`: sintaxe (`check`) → build → Worker (23) → Rules (17).

### Publicação

`.github/workflows/pages.yml` publica o `dist/` a cada push no `main`. **Antes do merge**, troque a fonte do Pages para "GitHub Actions" (ver `docs/ETAPA3-PUBLICACAO.md`).

## Fase 2 · Hotfixes absorvidos (feita)

Os 11 hotfixes e o `v36-11.js` saíram do runtime (arquivados em `archive/retired-features/fluidity-hotfixes-v36/`, com uma tabela de onde cada coisa foi parar).

`src/main.js` carrega `app.js` e depois `runtime.js`, na mesma posição em que antes carregavam `v36-11.js` e o agregador:

| Módulo | Conteúdo |
|---|---|
| `src/core/firebase.js` | instância única de app, Auth e Firestore |
| `src/core/auth-recovery.js` | login Google no APK (etapas + timeouts) e recuperação do vínculo |
| `src/themes/appearance-sync.js` | tema e compras em `userProfiles/{uid}.appearance` entre aparelhos |
| `src/admin/admin.js` | painel ADM e Sandbox (o `app.js` consulta `isAdminSandboxActive()`) |
| `src/ui/fluidity.js` | estado "ocupado", ajustes de imagem, barra de atalhos do perfil |
| `src/chat/incremental-render.js` | troca só as linhas do chat que mudaram |
| `src/android/index.js` | carrega a distribuição Android depois do login |
| `src/styles/runtime.css` | todo o CSS que os hotfixes injetavam, na mesma ordem |

No `app.js`: catálogo único de temas (base + 6 grátis), `ownedThemes()` único, Studio V2 como único seletor (`openThemeStudio` = `openThemeStudioV2`), Celestial suspenso por `ELO_DISABLED_THEMES`, `showToast` desligado por flag, e `switchTab`/`openProfileModal`/`updateCharacterPreview`/missões/jogo com o comportamento dos patches embutido.

As diferenças de comportamento (correções que os hotfixes pretendiam e não conseguiam) estão no `docs/CHANGELOG-V37.md`.

`window.currentUser`, `window.coupleId` e `window.coupleData` já são o estado compartilhado: o `app.js` atribui a eles sem `let`, e os módulos leem de `window`.

## Fase 3 · Dividir o `app.js` por domínio (pendente)

`src/core/` (auth, state, worker-client), `src/chat/`, `src/store/`, `src/games/`, `src/quests/`, `src/streak/`, `src/social/`, `src/notifications/`, `src/themes/`, `src/moments/`, `src/profile/`, `src/ui/`. As variáveis globais mutáveis do `app.js` que ainda são `let` (`activeTab`, `chatMessages`…) passam para um módulo de estado compartilhado. Os `onclick=` inline continuam usando `window.*`.
