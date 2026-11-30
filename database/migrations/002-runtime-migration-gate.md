# 002 — Isolamento das migrações de runtime

## Objetivo

Impedir que o carregamento normal de um relacionamento moderno execute escritas de migração apenas por abrir o aplicativo.

## Alteração

O runtime passa a calcular marcadores concretos de legado antes de executar M2/M3/M4:

- M2 `legacy-messages`: só roda quando existe `messages` legado com itens e `messagesMigrated` não é `true`.
- M3 `individual-economy`: só roda quando existe `stats.coins`, `missionCoins` ou saldo individual ausente/não numérico.
- M4 `relationship-cleanup`: só roda quando existe `logs`, `streak` ausente ou campos legados de check-in com tipo incorreto.

Relacionamentos atuais não recebem escrita automática por M2/M3/M4 se nenhum marcador legado existir.

## Relacionamentos novos

Novos relacionamentos passam a ser criados com `schemaVersion: 4`.

## Limite

A versão atual ainda não migra retroativamente relacionamentos existentes para `schemaVersion: 4`. Isso deve ser feito em uma migração controlada futura, depois de validarmos os dados de produção.

## Segurança

Nenhuma Rule de produção é alterada nesta etapa.
