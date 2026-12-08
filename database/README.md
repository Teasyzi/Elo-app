# Database (Firestore)

## Qual arquivo de Rules vale

| Arquivo | O que é | Publicar? |
| --- | --- | --- |
| **`firestore.rules`** | **As Rules da V37** (Worker obrigatório + Rules fechadas, com tudo da Etapa 5). É o arquivo que o `firebase.json` usa e o que `npm run test:rules` testa. | **Sim, este é o único**, na hora certa (veja abaixo). |
| `firestore.indexes.json` | Índices e TTL do Firestore. | Sim, com `--only firestore:indexes` (pode ir antes do app). |
| `rules-history/*` | Versões antigas e candidatas que nunca foram ou não são mais usadas. | **Nunca.** Só consulta. |

Fonte da verdade: a branch de trabalho mais nova (hoje `feat/etapa5`). O `main` ainda está na V36.12 e **não tem** a pasta `database/`.

## O que está publicado hoje (produção `elo-app-82e6e`)

A **baseline permissiva** copiada do Console em 2026-10-06 (`rules-history/firestore.rules.baseline-permissiva-2026-10-06`): qualquer pessoa logada lê e grava tudo. O app V36 depende disso.

## Quando publicar `firestore.rules`

As Rules da V37 **quebram o app V36** (ele grava moedas, Bolsa e vales pelo celular; a V37 só deixa o Worker fazer isso). A ordem está em [`docs/ETAPA3-PUBLICACAO.md`](../docs/ETAPA3-PUBLICACAO.md):

1. Worker V37 (`npx wrangler deploy`).
2. Índices (`firebase deploy --only firestore:indexes`).
3. App novo (merge no `main` + APK) e atualização obrigatória.
4. Rules no **staging** por alguns dias.
5. Rules em **produção**:
   ```powershell
   ..\.tools\node_modules\.bin\firebase deploy --only firestore:rules --project elo-app-82e6e
   ```

Antes do passo 5, salve uma cópia do que está no Console (Firestore → Regras) para poder voltar.

## Testes

Com o emulador no ar (`..\.tools\node_modules\.bin\firebase emulators:start --only firestore --project demo-elo`): `npm run test:rules` (testes em `tests/rules.test.mjs`).

## Outras pastas

`schema/`, `contracts/`, `security/`, `audit/`, `migrations/` e `maintenance/` são documentação das fases de segurança da V36 (outubro de 2026). Servem de histórico; o desenho atual dos dados está em `docs/CONTEXTO-ETAPA5.md` e no `docs/CHANGELOG-V37.md`.

## Regra operacional

Nenhuma exclusão de dados antigos ou alteração das Rules de produção sem backup e sem registrar a mudança no changelog.
