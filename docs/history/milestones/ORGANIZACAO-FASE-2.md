# Elo — Organização Fase 2

## Objetivo

Estabilizar o fluxo de build/versão e transformar a configuração do Firestore em código versionado, sem alterar dados de produção.

## Alterações

- `firebase.json` agora referencia Firestore e deixa de referenciar Firebase Functions.
- `functions/` foi arquivado em `archive/legacy-firebase-functions/`.
- `database/firestore.rules` recebeu um snapshot das Rules atuais.
- `database/firestore.indexes.json` foi criado com o estado atual conhecido (nenhum índice composto configurado).
- Criada documentação inicial do schema do Firestore.
- O `app.js` não mantém mais a versão Android antiga `34/0.9.0` nem uma segunda rotina de atualização.
- A preparação do Capacitor gera `www/elo-build-info.js` usando `android/app/build.gradle` como fonte de verdade.
- Esse artefato é injetado em `www/index.html` antes de `app.js`.
- A política de release foi documentada em `docs/RELEASE.md`.

## Não alterado

- Nenhum documento do Firestore.
- Nenhuma regra foi publicada no Firebase.
- Nenhuma versão do APK foi gerada/publicada.
- O `android-version.json` continua representando o último artefato de atualização publicado conhecido.

## Próximo passo

Validar o pipeline do Capacitor e, depois, revisar as Firestore Rules por coleção antes de qualquer limpeza de dados.
