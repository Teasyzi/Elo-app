# Estruturas legadas identificadas

## `users/{uid}`

Coleção de primeiro nível antiga. No código atual, a fonte principal do usuário está dividida entre:

- `userProfiles/{uid}`
- `relationships/{relationshipId}.users.{uid}`

A coleção `users` foi identificada como legado provável. Não excluir até o levantamento de UIDs órfãos estar concluído.

## `artifacts/{id}`

Coleção sem uso identificado no runtime atual. Contém artefatos de desenvolvimento/teste (`elo-app-rpg`, `elo-app-vanilla` e similares). Deve ser validada antes da exclusão.

## `relationships/{id}.messages`

Campo legado: o cliente atual usa a subcoleção `messages/` e mantém `messagesMigrated` como marcador.

## `relationships/{id}.logs`

Histórico legado crescente. O runtime atual já tenta removê-lo quando encontrado. A remoção definitiva será feita por migração registrada.
