# Migration 003 — Mark modern relationships as Schema 4

## Purpose
Registrar explicitamente quais relacionamentos já estão no modelo atual do Elo, evitando que migrações legadas dependam apenas da presença/ausência de campos.

## Safe procedure
1. Confirmar que o relacionamento foi criado/migrado para o modelo atual.
2. No Firestore Console, abrir `relationships/{relationshipId}`.
3. Adicionar o campo `schemaVersion` como `int` com valor `4`.
4. Não alterar nenhum outro campo nesta operação.
5. Registrar o ID do relacionamento e a data em `database/migrations/README.md`.

## Current production relationship
`7501` — confirmado no ambiente atual durante a auditoria.

## Important
- Esta migração é manual e intencionalmente NÃO é executada no carregamento normal do aplicativo.
- Relacionamentos de teste/legados só devem receber Schema 4 depois de confirmada a migração.
- Não remover os campos legados no mesmo passo; a limpeza será feita em uma etapa separada.

## Rollback
Se necessário, remova somente `schemaVersion` do documento. Não altere os demais dados.
