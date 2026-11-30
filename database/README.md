# Database

## Fonte de verdade

- `firestore.rules` — baseline atualmente publicada no Firebase; permissiva, apenas para recuperação/compatibilidade durante a migração.
- `firestore.rules.security-staging` — candidata para a próxima implantação; **não publicar ainda**.
- `SECURITY-TEST-PLAN-V2.md` — matriz de testes manuais para o Rules Playground.

## Regra operacional

Nenhuma exclusão de dados antigos ou alteração das Rules de produção deve acontecer sem backup e sem registrar a mudança em `migrations/`.
