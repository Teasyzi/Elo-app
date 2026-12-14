# Elo

Aplicativo de relacionamento com Web/PWA + Capacitor Android, Firebase e Cloudflare Worker/R2.

## Estado atual

- Runtime Web: `37.0-rc1`
- APK: a versão fica em `android/app/build.gradle`; a última publicada, em `android-version.json`.
- A branch feat/etapa5 inclui o atualizador obrigatório, o Ultra adaptativo e o Recanto ao vivo em teste local. A validação física e a publicação seguem docs/CONTEXTO-ETAPA5.md.
- Pet V1: aposentado do runtime e preservado em `archive/retired-features/pet-v1/`
- Firebase Functions: aposentado; o push atual usa Cloudflare Worker + FCM.
- `www/` e `dist/`: artefatos gerados pelo Vite, não são fonte e não devem ser versionados.

## Estrutura principal

- `index.html` + `src/main.js` — entrada do Vite.
- `src/app.js` — inicialização (listeners globais, primeiro render, login).
- `src/<domínio>/` — código do produto por domínio: `core`, `chat`, `themes`, `store`, `quests`, `streak`, `social`, `notifications`, `games`, `moments`, `elo`, `profile`, `home`, `ui` (mapa em `docs/ETAPA4-VITE.md`).
- `src/runtime.js` — ADM, sincronização de aparência, fluidez e login (módulos em `src/core`, `src/admin`, `src/themes`, `src/ui`).
- `archive/retired-features/fluidity-hotfixes-v36/` — hotfixes V36 aposentados (referência).
- `src/android/`, `src/content/`, `src/styles/` — distribuição Android, conteúdo e CSS.
- `shared/` — código usado pelo app e pelo Worker (catálogo e preços).
- `public/` — arquivos estáticos copiados como estão para o build.
- `android/` — projeto Capacitor/Android.
- `cloudflare-worker/` — Worker ativo.
- `database/` — Rules, índices, schema e migrações.
- `docs/` — documentação corrente.
- `docs/history/` — histórico de auditorias/fases.
- `docs/legacy/` — documentação antiga preservada.
- `archive/` — código aposentado.

## Firebase

Projeto: `elo-app-82e6e`.

Arquivos ativos:

- `firebase.json`
- `database/firestore.rules`
- `database/firestore.indexes.json`

As Rules de produção ainda não devem ser alteradas sem executar os testes da auditoria de segurança.

## Build Android

1. `npm ci`
2. `npm run android:release`, que gera o APK assinado e confere se ele abre até o login

Siga `docs/RELEASE.md` antes de publicar. `gerar-apk.ps1` e `gerar-apk.cmd` geram um APK de **depuração**, com outra assinatura: ele não instala por cima do Elo publicado e não serve para distribuir.

`android/app/build.gradle` define a versão do APK local. `android-version.json` representa o manifesto da última versão publicada/baixável.

## Desenvolvimento

### Web (Vite)

- `npm run dev` — servidor local com recarga.
- `npm run build` — gera `dist/` (publicado no GitHub Pages por `.github/workflows/pages.yml`).
- `npm test` — sintaxe, build, testes do Worker e das Rules (precisa do emulador).

Detalhes em `docs/ETAPA4-VITE.md`.

### Android

- `npm run android:sync`
- `npm run android:open`

## Documentação

Consulte `docs/RELEASE.md` para o processo de release e `docs/SOURCE-MAP-V1.md` para o mapa dos componentes ativos.
