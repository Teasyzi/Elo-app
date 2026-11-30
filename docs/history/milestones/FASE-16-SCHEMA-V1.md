# Fase 16 — Schema Firestore V1

Esta fase formaliza a documentação do modelo atual do Firestore antes de qualquer migração destrutiva.

## Resultado

- `database/schema/` agora é a referência humana do banco.
- `relationshipId` na coleção legada `users` está marcado como legado; `userProfiles/{uid}.coupleId` permanece como referência atual do cliente.
- O relacionamento continua como documento principal do casal; dados de crescimento independente continuam em subcoleções.
- Não foi alterado nenhum documento real do Firebase.
- Nenhuma regra de produção foi publicada.

## Decisões

### Manter

`admins`, `userProfiles`, `relationships`, `eloInvites`, `eloSocialChats`.

### Legado controlado

`users`, `artifacts`, `relationships.*` legado (`messages`, `logs`, marcadores de migração).

### Próxima decisão técnica

Finalizar contratos de escrita para `economy`, `pets`, `quests`, `streak` e `social` antes de fechar as Rules definitivas.
