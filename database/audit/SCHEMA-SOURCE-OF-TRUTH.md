# Fontes usadas para o Schema V1

1. Código do cliente principal (`app.js`) e módulos carregados em runtime.
2. Estrutura visível do Firestore enviada durante a auditoria, com foco no relacionamento de produção `7501`.
3. Histórico de migração registrado no próprio projeto (`database/migrations/registry.json`).

## Limitação

O schema descreve **campos observados/esperados pelo cliente atual**. Ele não afirma que todos os relacionamentos antigos tenham exatamente os mesmos campos.
