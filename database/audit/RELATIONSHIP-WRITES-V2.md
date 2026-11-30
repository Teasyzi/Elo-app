# Elo — Matriz consolidada de escritas do Relationship v2

| Grupo | Escritas observadas | Origem | Risco | Ação |
|---|---|---|---|---|
| Perfil do usuário | `users.{uid}.name`, `character`, `photoUrl` | edição de perfil/sincronização | médio | restringir ao próprio UID |
| Presença | `users.{uid}.typing`, `lastSeen` | presença/chat | baixo | restringir ao próprio UID |
| Check-in | `users.{uid}.checkedInToday`, `lastCheckInDate`, `streak.*`, `stats.*` | check-in | alto | regra de transição |
| Economia | `users.{uid}.coins`, `xp`, `inventory` | loja/missões/pets | crítico | revisar arquitetura |
| Pets | `pet`, `petCollection`, `petActiveId`, `petEggProposal`, `petEggInventory`, `petIncubator` | jogo de pets | alto | regra por transição |
| Missões | `quests.*`, recompensas em coins/xp | quests | alto | validar estado anterior |
| Social | `social.*` | amizades | alto | permitir apenas operações de amizade válidas |
| Humor | `moodCheckins.{uid}` | check-in de humor | baixo | restringir ao próprio UID |
| Data | `relationshipStartDate*` | edição de data | médio | restringir a membros/campos |
| Quick Game | `quickGame.*`, `quickStats.*`, `quickGameLastResult` | jogo rápido | médio/alto | validar transições |
| Conquistas | `achievements.*` | achievements | alto | evitar desbloqueio arbitrário |
| Migração | `logs`, `messagesMigrated`, correções de economia | boot do app | alto | remover do runtime |
| Encerramento | delete relacionamento + subcoleções | `leaveElo` | crítico | mover para fluxo administrativo/backend |
