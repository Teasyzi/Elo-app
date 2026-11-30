# Staging e emulador — Etapa 0

Objetivo: testar Rules, migrações e mudanças de dados **sem tocar** no projeto de produção `elo-app-82e6e`.

## 1. Fluxo de branches

- `main` — o que está publicado. Só recebe merge de branch testada.
- `reorg/v37` — base organizada (Etapa 0).
- Uma branch por etapa/correção: `fix/notif-categorias`, `feat/jardim`, etc.
- Toda mudança passa por um PR para `main`.

## 2. Emulador local (gratuito, sem conta)

Requer Node 18+ e Java 11+.

```powershell
npm install -g firebase-tools
firebase emulators:start --only auth,firestore --project demo-elo
```

- A interface abre em http://localhost:4000.
- O prefixo `demo-` faz o emulador funcionar sem nenhum projeto real e sem acessar a nuvem.
- As Rules usadas são as de `database/firestore.rules`. Para testar um candidato, copie-o de `database/rules-history/` para esse arquivo **numa branch**.

## 3. Projeto Firebase de staging (feito por você no console)

1. Em https://console.firebase.google.com, crie o projeto `elo-app-staging` (plano Spark).
2. Ative o **Authentication** com o provedor Google e o **Firestore** em `southamerica-east1` (ou na mesma região do projeto de produção).
3. Registre um app Web e copie o `firebaseConfig`.
4. No repositório:
   ```powershell
   firebase login
   firebase use --add
   ```
   Escolha `elo-app-staging` e dê o alias `staging`.
5. Para publicar Rules **somente no staging**:
   ```powershell
   firebase deploy --only firestore:rules --project staging
   ```

> Nunca rode `firebase deploy` sem `--project staging` enquanto estiver testando.

## 4. Worker de staging

```powershell
cd cloudflare-worker
npx wrangler deploy --env staging
```

Antes do deploy, adicione um bloco `env.staging` ao `wrangler.jsonc` com `FIREBASE_PROJECT_ID = elo-app-staging`, um bucket R2 separado (`elo-chat-media-staging`) e o secret `FIREBASE_SERVICE_ACCOUNT_JSON` da conta de serviço **do staging** (`npx wrangler secret put ... --env staging`).

## 5. Próximo passo no código

Selecionar o `firebaseConfig` e o `ELO_PUSH_ENDPOINT` por ambiente (por exemplo, `?env=staging` ou hostname). Isso entra na Etapa 1, junto com as primeiras correções.
