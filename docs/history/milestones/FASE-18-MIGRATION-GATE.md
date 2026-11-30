# Fase 18 — Runtime Migration Gate

Esta fase isola as migrações legadas que ainda existiam no `app.js`.

### Mantido

- `ensureEloInvite`: tratado como manutenção do ciclo de convite, não como migração genérica.
- `restoreCoupleFromProfile`: continua sendo o caminho de restauração da sessão.

### Alterado

- Migração de mensagens antigas só executa quando há mensagens legadas concretas.
- Migração da economia só executa quando há marcadores da estrutura antiga.
- Limpeza de `logs`/check-in/streak só executa quando há marcadores de legado.
- Relacionamentos novos recebem `schemaVersion: 4`.

### Não alterado

- Firestore real.
- Rules publicadas.
- Dados existentes.
- APK distribuído.

Próximo marco: validar o build e depois desenhar a migração controlada para os relacionamentos de produção existentes.
