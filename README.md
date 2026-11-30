# Elo

Aplicativo de relacionamento com Web/PWA + Capacitor Android, Firebase e Cloudflare Worker/R2.

## Estado atual

- Runtime Web: `36.12-rc6`
- APK local: `versionName 0.9.1-rc6`, `versionCode 40`
- Pet V1: aposentado do runtime e preservado em `archive/retired-features/pet-v1/`
- Firebase Functions: aposentado; o push atual usa Cloudflare Worker + FCM.
- `www/`: artefato gerado, não é fonte e não deve ser versionado.

## Estrutura principal

- `app.js` — runtime principal do produto.
- `v36-11.js` — funcionalidades auxiliares.
- `app-fluidity.js` — agregador dos módulos de fluidez/hotfixes.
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

1. `npm install`
2. `npm run prepare:android:web`
3. `npx cap sync android`
4. abrir/gerar o projeto Android

Para uma build automatizada no Windows, use `gerar-apk.ps1` ou `gerar-apk.cmd`.

`android/app/build.gradle` define a versão do APK local. `android-version.json` representa o manifesto da última versão publicada/baixável.

## Desenvolvimento

### CSS

- `npm run dev:css`
- `npm run build:css`

### Android

- `npm run android:sync`
- `npm run android:open`

## Documentação

Consulte `docs/RELEASE.md` para o processo de release e `docs/SOURCE-MAP-V1.md` para o mapa dos componentes ativos.
