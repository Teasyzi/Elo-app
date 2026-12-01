# Mapa da fonte ativa — V1

## Entrada Web/PWA (Vite, Etapa 4)

- `index.html` → `src/main.js`
- `src/sw.js` (template do Service Worker; o build gera `sw.js`)
- `public/` (`manifest.json`, `404.html`, `icons/`)
- `android-version.json` (fica na raiz; o build copia)

## Runtime ativo

- `src/app.js` (inicialização) + 54 módulos por domínio em `src/<domínio>/` (mapa em `docs/ETAPA4-VITE.md`)
- `src/core/`, `src/admin/`, `src/themes/`, `src/ui/`, `src/chat/`
- `src/runtime.js` (ADM, aparência, fluidez, login; os 11 hotfixes foram absorvidos na Etapa 4)
- `src/android/android-rc2-guard.js`
- `src/android/android-distribution-v36-12.js`
- `src/content/elo-content-v37.js`
- `shared/elo-economy-v37.js` (também usado pelo Worker)
- `src/styles/tailwind.css`, `src/styles/styles.css`, `src/styles/runtime.css`

## Build

- `vite.config.mjs` + `scripts/vite-plugins.mjs`
- `scripts/prepare-capacitor.mjs` (`vite build --mode android` → `www/`)
- `gerar-apk.ps1`
- `gerar-apk.cmd`
- `.github/workflows/pages.yml` (`dist/` → GitHub Pages)

## Banco/backend

- `firebase.json`
- `database/firestore.rules`
- `database/firestore.indexes.json`
- `cloudflare-worker/wrangler.jsonc`
- `cloudflare-worker/src/index.js`
- `android/`

## Histórico

- `archive/` — código aposentado.
- `docs/history/` — auditorias e marcos.
- `docs/legacy/` — documentação antiga.
