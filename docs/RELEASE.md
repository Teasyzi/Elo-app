# Política de versão e release do Elo

## Fonte da verdade do APK local

A versão que será empacotada no APK é definida em `android/app/build.gradle`:

- `versionName` = versão exibida ao usuário.
- `versionCode` = código numérico do Android.

O script `npm run prepare:android:web` lê esses dois valores automaticamente.

## Manifesto de atualização publicado

`android-version.json` representa **a última versão publicada e baixável** pelo mecanismo de atualização. Ele pode temporariamente ser diferente do APK local em desenvolvimento.

Só atualize esse manifesto para uma nova versão depois que o APK correspondente estiver publicado no GitHub Releases e os campos `downloadUrl`, `sha256` e `sizeBytes` forem conferidos.

## Fluxo recomendado

1. Alterar `versionName` e `versionCode` em `android/app/build.gradle`.
2. Executar `npm run prepare:android:web`.
3. Gerar e testar o APK.
4. Publicar o APK no GitHub Releases.
5. Atualizar `android-version.json` para apontar para o artefato publicado.
6. Conferir SHA-256 e tamanho do arquivo.

Nunca use um `versionCode` menor que o de uma versão já distribuída para o mesmo canal.
