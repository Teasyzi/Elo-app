# Elo — Security Test Matrix V3

## Nível 1 — testes simples no Rules Playground

| Caminho | Teste permitido | Teste negado |
|---|---|---|
| `admins/{uid}` | admin lê documento permitido | usuário comum lê outro admin / tenta escrever |
| `userProfiles/{uid}` | dono lê e atualiza campo permitido | dono altera campo arbitrário / usuário lê perfil de outro |
| `fcmTokens/{tokenId}` | dono cria/lê/exclui o próprio token | outro UID acessa o token |
| `eloInvites/{code}` | convidado autenticado lê convite aberto | usuário não autenticado / convite fechado |
| `relationships/{id}` | membro lê | usuário externo lê |
| `messages/{id}` | membro cria mensagem com `senderId` próprio | sender forjado / externo |
| `messages/{id}` | autor edita texto de sua mensagem | parceiro edita texto alheio |
| `messages/{id}` | usuário reage/favorita/ouviu com sua própria chave | usuário altera a chave de outro UID |
| `moments/{id}` | membro cria com `senderId` próprio | cria em nome de outro UID |
| `notifications/{id}` | destinatário muda `read` | altera `title`, `body`, `senderUid` ou conteúdo |
| `users/{id}` | nenhum | qualquer acesso |
| `artifacts/{path}` | nenhum | qualquer acesso |

## Nível 1B — fluxo atômico

Executar separadamente em ambiente que suporte estado inicial e operações em lote:

- criação de Elo + convite + perfil;
- entrada no Elo + perfil + fechamento do convite.

## Nível 2 — state-dependent

Deixar para fase posterior:

- streak/check-in;
- quests;
- dailyQuestion;
- quickGame;
- achievements;
- social friend requests/friends;
- cápsulas.

## Nível 3 — economia

Não bloquear `coins`/`xp` definitivamente antes da migração para operação confiável.
