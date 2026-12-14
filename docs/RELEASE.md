# Gerar e publicar o APK do Elo

Regra principal: **só publique um APK que passou em `npm run android:release` e abriu num celular.** `npm run build`, `npm run check` e os testes de unidade não abrem o app dentro do Android. As versões rc7, rc8 e rc9 passaram em todos eles e travavam em "Preparando seu Elo" (veja [o que aconteceu](#o-que-aconteceu-na-rc7-rc8-e-rc9)).

## 1. Antes de começar

- `git status` sem mudanças de outra pessoa e branch `feat/etapa5` atualizada.
- JDK 21 e Android SDK 36 instalados, com `JAVA_HOME` e `ANDROID_HOME` apontando para eles.
- `android/elo-release.jks` e `android/keystore.properties` no lugar. Sem eles o APK sai sem assinatura. Nunca vão ao git.
- Edge ou Chrome instalado (a conferência abre o APK nele).

## 2. Mudar a versão

Em `android/app/build.gradle`:

- `versionCode`: some 1. Nunca repita nem diminua um número já publicado.
- `versionName`: por exemplo, `0.9.2-rc10`.

É o único lugar. O build lê esses valores e coloca dentro do app. **Não** mexa em `android-version.json` agora.

## 3. Gerar

```powershell
npm run android:release
```

O comando gera o site do APK, sincroniza o Capacitor, compila assinado e confere o resultado. Não rode o `gradlew` sozinho nem use o botão Run do Android Studio: eles podem empacotar um site antigo ou assinar com outra chave.

O arquivo sai em `android/app/build/outputs/apk/release/app-release.apk`.

## 4. Ler a conferência

O fim do comando precisa ficar assim:

```
OK   sem internet: login em 0.7 s
OK   servidor sem resposta: login em 4.0 s
OK   atualização opcional: login em 0.6 s
OK   atualização obrigatória: bloqueio em 0.2 s
O APK abre até o login.
sha256: ...
sizeBytes: ...
```

Qualquer `FALHA` mostra o erro e a linha. Corrija antes de continuar. Para conferir outro arquivo: `npm run android:check -- caminho/do/app.apk`.

A conferência (`scripts/check-apk-boot.mjs`) usa os arquivos de dentro do APK e a ponte do Capacitor, mas roda no navegador do PC. Ela não testa o login do Google, a câmera, as notificações, o instalador nem a velocidade do celular.

Confira também a assinatura. O SHA-256 do certificado tem de ser igual a `signingCertificateSha256` em `android-version.json`:

```powershell
& "$env:ANDROID_HOME\build-tools\36.0.0\apksigner.bat" verify --print-certs android\app\build\outputs\apk\release\app-release.apk
```

## 5. Testar num celular

Instale por cima da versão que já está lá, sem desinstalar:

```powershell
& "$env:ANDROID_HOME\platform-tools\adb.exe" install -r android\app\build\outputs\apk\release\app-release.apk
```

Sem cabo, envie o arquivo para o celular e abra por lá.

1. Abre até o login, ou direto na Início se a pessoa já estava conectada.
2. Fecha e abre de novo, uma vez com internet e outra no modo avião.
3. Entra com o Google e abre o Recanto.

Se não instalar, o `adb` diz o motivo:

| Resposta | O que é | O que fazer |
|---|---|---|
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | O Elo instalado tem outra assinatura (APK 40 ou anterior, ou versão de teste) | Desinstalar o antigo e instalar de novo |
| `INSTALL_FAILED_VERSION_DOWNGRADE` | Já existe uma versão mais nova no aparelho | Gerar com `versionCode` maior |
| `INSTALL_FAILED_INSUFFICIENT_STORAGE` | Falta espaço | Liberar espaço no celular |
| `INSTALL_PARSE_FAILED_...` | Arquivo incompleto ou corrompido | Enviar de novo e comparar o SHA-256 |

## 6. Publicar

Só com o ok do usuário, nesta ordem:

1. Commit e push da versão na `feat/etapa5`.
2. Criar a Release `v<versionName>` com o APK renomeado para `app-android-release-<versionName>.apk`.
3. Baixar o arquivo da Release e comparar o SHA-256 com o da conferência.
4. Atualizar `android-version.json`: `versionName`, `versionCode`, `downloadUrl`, `sha256`, `sizeBytes` e `changes`.
5. Levar ao `main`. Os APKs instalados leem o arquivo de lá, então é neste momento que a atualização aparece para todos.
6. `minimumVersionCode` só sobe depois que a versão nova abriu nos celulares. Os APKs até o 46 não leem esse campo.
7. `MIN_ANDROID_VERSION` no Worker por último. É ele que barra os APKs até o 46.

Se a versão publicada estiver com problema, volte o `android-version.json` para a última boa antes de investigar. Não publique outra tentativa sem reproduzir o erro.

## 7. Se o app travar ao abrir

1. Rode `npm run android:check` no mesmo arquivo. Se falhar, o erro aparece ali.
2. Se passar, o problema depende do aparelho. Gere um APK de depuração (`cd android`, depois `.\gradlew.bat assembleDebug`), instale e abra `chrome://inspect` no PC com o cabo ligado. O de depuração tem outra assinatura: é preciso desinstalar o Elo antes.
3. "Preparando seu Elo" parado quer dizer que o JavaScript parou antes do login. Procure o primeiro erro, não a última coisa que mudou.

Ao mexer em código que roda no APK:

- `window.Capacitor.Plugins.X.addListener()` devolve `{ remove }`, **não** uma Promise. Use `await` ou nada; nunca `.then` ou `.catch` direto. Os outros métodos dos plugins devolvem Promise.
- Um erro solto no topo de um módulo importado por `src/app.js` ou `src/runtime.js` derruba o app inteiro. O que roda antes do login precisa de `try/catch` e de seguir em frente.

## O que aconteceu na rc7, rc8 e rc9

A atualização obrigatória entrou na rc7 com `updater.addListener(...)?.catch(...)` em `src/android/update-gate.js`. Dentro do APK isso dá `TypeError: .catch is not a function` enquanto o app carrega, e nada depois disso roda. No navegador o trecho é pulado, por isso os testes passavam. A rc8 e a rc9 mudaram o prazo da internet, que não era a causa. Corrigido na rc10, com a conferência do passo 4 para isso não se repetir.
