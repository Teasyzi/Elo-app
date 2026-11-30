# Elo — Repository Source of Truth V2

## Código ativo

- `index.html` é a entrada Web/PWA.
- `app.js` é o runtime principal.
- `app-fluidity.js` e os módulos `app-fluidity-*` ainda são carregados pelo runtime e não devem ser arquivados sem nova auditoria.
- `scripts/prepare-capacitor.mjs` prepara `www/` para o Capacitor.
- `www/` é artefato gerado e permanece ignorado pelo Git.

## Firebase

- `firebase.json` referencia somente `database/firestore.rules` e `database/firestore.indexes.json`.
- `database/firestore.rules` é a única Rules ativa na árvore do projeto.
- Outras versões de Rules ficam em `database/rules-history/` para histórico e não devem ser publicadas diretamente.

## Android

- `android/app/build.gradle` é a fonte da versão local do APK.
- `android-version.json` representa o manifesto da versão Android publicada/baixável.

## Histórico

Documentação histórica e funcionalidades aposentadas permanecem em `docs/legacy/` e `archive/`.
