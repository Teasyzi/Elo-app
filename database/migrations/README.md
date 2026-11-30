# Migrações do Firestore

As migrações deste diretório são operações de manutenção versionadas. Elas não devem ser executadas implicitamente a cada abertura do aplicativo.

## Estado atual

| ID | Nome | Status | Observação |
|---|---|---|---|
| M1 | ensure-elo-invite | runtime/compatibilidade | Convites modernos |
| M2 | legacy-messages | runtime condicionado | Manter apenas para legado real |
| M3 | individual-economy | runtime condicionado | Forte candidata a aposentadoria após Schema 4 |
| M4 | relationship-cleanup | runtime condicionado | Forte candidata a aposentadoria após Schema 4 |
| M5 | native-session-profile-backfill | runtime/compatibilidade | Revisar separadamente |
| 003 | mark-modern-relationships-schema-v4 | manual | Marca relacionamentos modernos como Schema 4 |

## Procedimento de registro
Para cada migração manual, registrar:
- data;
- operador;
- relacionamento(s) afetado(s);
- resultado;
- observações.
