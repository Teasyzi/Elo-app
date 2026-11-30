# Fase 19 — Versionamento explícito do Schema

Esta fase formaliza `schemaVersion` no relacionamento para separar dados modernos de estruturas legadas.

## Objetivo
Parar de inferir o estado do banco apenas pela presença/ausência de campos.

## Schema atual
O modelo moderno é identificado por `schemaVersion: 4`.

## Segurança
Nenhuma Rule de produção foi publicada nesta fase.
Nenhum dado foi alterado automaticamente.

## Próximo passo
Marcar manualmente o relacionamento atual `7501` com `schemaVersion = 4` e somente depois revisar a aposentadoria das migrações antigas no runtime.
