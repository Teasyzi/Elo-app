# Fase 29 — Build Readiness

## Resultado da auditoria

- O projeto usa Capacitor 8.
- `android/app/build.gradle` está em `versionCode 40` / `versionName 0.9.1-rc6`.
- `compileSdkVersion = 36` e `targetSdkVersion = 36`.
- Android Gradle Plugin = 8.13.0.
- Gradle Wrapper = 8.14.3.
- O `index.html` referencia os assets locais existentes.
- Os 11 imports locais de `app-fluidity.js` existem na raiz do projeto.
- O `www/` continua tratado como artefato regenerável.

## Validação executada neste ambiente

A validação de código chegou até a cadeia de build, mas o ambiente de análise não consegue baixar dependências externas.

`npm ci` não pôde ser concluído porque o ambiente não tinha o pacote `yauzl` em cache.

`npm run prepare:android:web` não pôde ser executado por falta do binário instalado do Tailwind após a instalação parcial.

O Gradle Wrapper não pôde baixar `gradle-8.14.3-all.zip` porque o ambiente não tinha acesso DNS a `services.gradle.org`.

Portanto, **o build completo do APK ainda não foi validado aqui**. Isso é uma limitação do ambiente de análise, não evidência de falha do projeto.

## Ajustes desta fase

`gerar-apk.ps1` agora:

1. exige Node.js 22+ antes do build;
2. evita compilar o CSS duas vezes;
3. mantém `prepare:android:web` como responsável pelo CSS + preparação do `www`;
4. mantém o restante da cadeia Capacitor/Gradle sem mudança de comportamento.

## Próximo teste no Windows

Na pasta desta fase:

```text
1. npm ci
2. gerar-apk.cmd
```

O script deve parar imediatamente se Node.js < 22 estiver sendo usado.
