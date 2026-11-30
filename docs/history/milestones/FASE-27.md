# Fase 27 — Repository Source of Truth Cleanup

Mudanças seguras de organização, sem alterar o runtime do aplicativo e sem alterar o Firebase.

- versões históricas/candidatas de Rules foram movidas para `database/rules-history/`;
- `database/firestore.rules` continua sendo o único arquivo ativo referenciado por `firebase.json`;
- `README-NOTIFICACOES.md` foi movido para `docs/notifications/README.md`;
- `COMO-ATUALIZAR.txt` foi movido para `docs/release/COMO-ATUALIZAR.md`;
- `firestore-notifications.rules.txt` foi movido para `database/rules-history/`;
- `www/` continua sendo artefato gerado/ignorado.
