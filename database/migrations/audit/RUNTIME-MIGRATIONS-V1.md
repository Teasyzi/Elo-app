# Elo — Runtime Migrations V1

## Objetivo
Registrar toda escrita automática feita pelo cliente durante o carregamento de um relacionamento, para que essas migrações não sejam confundidas com o fluxo normal do aplicativo.

## Migrações identificadas

### M1 — Recriação do convite
**Origem:** `restoreCoupleFromProfile()` → `ensureEloInvite()`

**Escreve:** `eloInvites/{relationshipId}` quando o convite não existe.

**Status:** manter temporariamente; será substituída pelo fluxo de convite oficial/administrativo.

### M2 — Migração de mensagens legadas
**Origem:** `migrateLegacyMessages()`

**Lê:** `relationships/{id}.messages`

**Escreve:** `relationships/{id}/messages/{messageId}` e `messagesMigrated=true`.

**Status:** legado. Não deve continuar sendo necessário para relacionamentos já migrados.

### M3 — Migração de economia
**Origem:** `ensureIndividualEconomy()`

**Converte:** `stats.coins` / `missionCoins` para saldos individuais em `users.{uid}.coins` e `users.{uid}.xp`.

**Status:** legado de alta prioridade. Não é um fluxo normal de usuário.

### M4 — Higienização do relationship
**Origem:** `setupSync()`

**Converte/remove:** `logs`, `checkedInToday` ausente, `lastCheckInDate` ausente, `streak` ausente.

**Status:** legado/compatibilidade. Deve ser separado do listener normal.

### M5 — Backfill do perfil no restore nativo
**Origem:** `app-fluidity-hotfix-v36-12-session-restore.js`

**Escreve:** `userProfiles/{uid}` com dados de recuperação de vínculo.

**Status:** compatibilidade de sessão. Precisa de regra específica ou migração confiável.

## Regra arquitetural futura

O cliente não deve decidir automaticamente quais documentos precisam de migração toda vez que abre um relacionamento.

Fluxo desejado:

`schemaVersion atual` → `migration registry` → migração idempotente → gravação do novo `schemaVersion`.

Para migrações privilegiadas (economia, limpeza de campos, exclusões), preferir backend confiável/Cloudflare Worker em vez de confiar no cliente.

## Observação crítica

Não remover as migrações do cliente nesta etapa. Alguns relacionamentos antigos podem depender delas. Primeiro separar produção atual de legado e confirmar que os relacionamentos atuais estão em schema estável.
