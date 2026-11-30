# Migration 004 — Retirar migrações legadas do runtime para Schema 4+

## Objetivo

Impedir que relacionamentos já marcados como `schemaVersion >= 4` executem automaticamente as migrações históricas M2, M3 e M4 durante a abertura do Elo.

## Alteração

`getLegacyMigrationState()` agora retorna todas as flags como `false` quando `schemaVersion >= 4`.

Isso desativa no runtime normal:

- M2 — migração de mensagens legadas;
- M3 — migração de economia individual;
- M4 — limpeza/backfill de campos legados.

## O que continua ativo

- M1 — criação/recriação de `eloInvites` é fluxo atual e não é tratada como migração legada;
- recuperação de perfil e sincronização normal;
- listeners de mensagens/momentos/notificações;
- sincronização normal do relacionamento.

## Regra operacional

Não apagar as funções históricas nesta etapa. Elas permanecem no histórico do projeto para manutenção de relacionamentos antigos (`schemaVersion < 4`) e referência.

## Validação esperada

Para `relationships/{id}` com:

```text
schemaVersion: 4
```

a abertura do aplicativo não deve disparar as gravações históricas M2/M3/M4.
