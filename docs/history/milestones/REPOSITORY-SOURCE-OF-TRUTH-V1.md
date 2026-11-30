# Elo — Source of Truth do Repositório v1

## Objetivo
Definir onde cada tipo de informação deve ser editado, para evitar cópias divergentes.

## Código-fonte
- `index.html`, `app.js`, `v36-11.js`, `app-fluidity.js` e seus módulos são fonte de código.
- `www/` é saída gerada pelo `scripts/prepare-capacitor.mjs`; não deve receber edições manuais.

## Android
- `android/app/build.gradle` é a fonte da versão do APK local (`versionName`/`versionCode`).
- `android-version.json` é o manifesto da última versão Android publicada/baixável; pode ser diferente da build local durante desenvolvimento.
- `android-distribution-v36-12.js` recebe a versão do Gradle no processo de preparação do APK.

## Firestore
- `database/firestore.rules` é o único arquivo apontado pelo `firebase.json` para publicação.
- `database/firestore.indexes.json` é a fonte versionada dos índices.
- regras de staging/candidatas ficam separadas e não são publicadas automaticamente.
- `database/schema/` documenta o contrato humano do banco.
- `database/migrations/` registra mudanças de schema e dados.

## Service Worker
- `sw.js` usa uma única revisão canônica dos assets ativos.
- O cache deve ser versionado quando o runtime mudar, evitando manter duas URLs diferentes para o mesmo módulo ativo.
