# Etapa 3 — Como publicar (Worker obrigatório + Rules fechadas)

A ordem importa. O app novo **depende** das rotas novas do Worker, e as Rules novas **quebram** apps antigos (que ainda gravam moedas pelo celular). Siga os passos na ordem.

## 0. Antes de tudo: testes

Com o emulador rodando:
```powershell
cd C:\Users\aqueiroz\Desktop\Elo-NEW\Elo-app
..\.tools\node_modules\.bin\firebase emulators:start --only firestore --project demo-elo
```

Em outro terminal:
```powershell
cd C:\Users\aqueiroz\Desktop\Elo-NEW\Elo-app; npm install; npm --prefix database/tests install; npm test
```

O `npm test` roda a sintaxe de todos os arquivos (como módulos, do jeito que o navegador carrega), os testes do Worker e os testes das Rules. Tudo precisa passar.

## 1. Worker (pode ir já)

```powershell
cd C:\Users\aqueiroz\Desktop\Elo-NEW\Elo-app\cloudflare-worker; npx wrangler deploy
```

- É compatível com o app antigo: as rotas antigas (`/push`, `/media`, `/notification-action`) continuam iguais.
- Rotas novas: `/economy`, `/social`, `/elo`.
- Recomendado: trocar `ALLOWED_ORIGIN` de `*` para o endereço do app web.

## 2. App novo (web + APK)

1. Fazer o merge das branches da V37 no `main` (Etapas 0 → 3, ou até a 4). O GitHub Pages publica a web.
   - **A partir da Etapa 4 (Vite):** antes do merge, mude em *Settings → Pages → Build and deployment → Source* para **GitHub Actions**. O workflow `.github/workflows/pages.yml` gera e publica o `dist/`. Se a fonte continuar em "Deploy from a branch", o Pages serve a raiz do repositório, que não roda mais sem build (o `index.html` aponta para `src/main.js`).
2. Subir a versão do APK em `android/app/build.gradle` (ex.: `versionCode 41`, `versionName "0.10.0"`) e gerar a build (`gerar-apk.ps1`).
3. Publicar o APK e atualizar `android-version.json` com a versão nova.

## 3. Atualização obrigatória

Quando o APK novo estiver publicado, defina em `android-version.json`:
```json
"minimumVersionCode": 41
```
Assim quem estiver com APK antigo é obrigado a atualizar. No web/PWA, o Service Worker busca o código novo sozinho (network-first).

Confira se os dois de cada casal já atualizaram. O campo `userProfiles/{uid}.androidAppVersionCode` mostra a versão de cada aparelho.

## 4. Rules no staging

1. Crie o projeto `elo-app-staging` (veja `docs/STAGING-SETUP.md`).
2. Publique as Rules **só no staging**:
   ```powershell
   ..\.tools\node_modules\.bin\firebase deploy --only firestore:rules --project staging
   ```
3. Use o app apontando para o staging por alguns dias: compras, check-in, missões, vales, chat, amizade, criar, entrar e encerrar Elo.

## 5. Rules em produção

```powershell
..\.tools\node_modules\.bin\firebase deploy --only firestore:rules --project elo-app-82e6e
```

### Se algo der errado (voltar atrás em 1 minuto)

```powershell
Copy-Item database\rules-history\firestore.rules.baseline-permissiva-2026-10-06 database\firestore.rules
```

```powershell
..\.tools\node_modules\.bin\firebase deploy --only firestore:rules --project elo-app-82e6e
```

Depois, investigue com o emulador e volte o arquivo para as Rules da V37 com `git checkout -- database/firestore.rules` (a foto `rules-history/firestore.rules.v37-etapa3` está desatualizada).

## O que as Rules garantem

- Cada casal só lê e escreve o próprio Elo. Nenhum casal lê dados de outro.
- O app **não** altera: moedas, XP, Bolsa (`inventory`), Chama (`streak`, `stats.streak`), missões (`quests`), amizades (`social`), `schemaVersion`, nem os dados do parceiro.
- Presentes e vales não podem ser criados pelo app (só o Worker, que cobra).
- Temas pagos, partículas e tema personalizado só entram no perfil pelo Worker.
- Sinergia só sobe pouco por vez. Conquistas só são acrescentadas. A pergunta do dia aceita só a própria resposta.
- Elos só são criados, trocados e apagados pelo Worker.
- Qualquer caminho não listado (inclusive os legados `users/*` e `artifacts/*`) fica fechado.
