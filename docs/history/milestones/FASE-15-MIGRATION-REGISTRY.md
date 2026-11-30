# Fase 15 — Registro de Migrações

## Objetivo

Separar definitivamente "abertura normal do app" de "migração de banco".

## O que foi alterado nesta fase

- Criado `database/migrations/registry.json`.
- Registradas as cinco migrações client-side encontradas no runtime.
- Documentado o congelamento de novas migrações inline até que o relacionamento atual tenha uma versão de schema definida.
- Nenhum dado do Firebase foi alterado.
- Nenhuma Rule de produção foi alterada.
- Nenhuma migração existente foi removida do `app.js`.

## Decisão

Esta fase é deliberadamente não destrutiva. O objetivo é criar uma fonte de verdade para as próximas etapas sem quebrar relacionamentos antigos.
