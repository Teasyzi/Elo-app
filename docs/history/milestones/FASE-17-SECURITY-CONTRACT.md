# Fase 17 — Contrato de Escrita do Firestore

Esta fase não altera dados do Firebase e não altera a regra de produção. Ela consolida as permissões necessárias antes do ruleset definitivo.

Arquivos:
- `database/security/RELATIONSHIP-WRITE-CONTRACT-V1.md`
- `database/security/RELATIONSHIP-FIELD-MAP.json`
- `database/security/FINAL-RULES-BUILD-ORDER.md`

Próximo marco: remover/isolar as migrações de runtime que ainda escrevem campos legados. Depois disso será possível aplicar bloqueios de campo mais rígidos sem depender do comportamento antigo do cliente.
