# Elo — Security Test Matrix V2

## Nível 1

| Area | Positive | Negative |
|---|---|---|
| admin | admin lê próprio/permitido | usuário comum não altera admin |
| userProfile | usuário lê/escreve próprio contrato | usuário lê/escreve perfil de outro |
| fcmTokens | dono CRUD | outro usuário negado |
| invite | fluxo válido open -> closed | usuário externo não fecha/constrói convite |
| relationship read | membro lê | externo não lê |
| relationship identity | membro altera apenas própria identidade | altera parceiro/estrutura arbitrária => negado |
| mood | usuário altera próprio humor | escreve humor do parceiro => negado |
| notifications | destinatário marca read | altera title/body/sender => negado |
| message create | membro cria mensagem com tipo válido | não membro / sender forjado => negado |
| message self-map | próprio reaction/favorite/heard/read | altera mapa de outro UID => negado |
| moment | membro cria como próprio senderId | cria em nome de outro => negado |
| social chat | amizade válida | membro externo/amizade inexistente => negado |
| legacy | qualquer acesso => negado | confirmar users/artifacts |

## Nível 2

Testes state-dependent devem validar `resource.data` -> `request.resource.data` em ambiente que possua estado inicial real.

- streak/check-in
- quests
- dailyQuestion
- quickGame
- quickGameLastResult
- achievements
- social friend request/friendship
- cápsulas

## Nível 3

Quando a economia migrar para operação confiável:

- compra válida => permitido;
- saldo insuficiente => negado;
- alteração manual de `coins` => negado;
- alteração manual de `xp` => negado;
- recompensa duplicada => negado.
