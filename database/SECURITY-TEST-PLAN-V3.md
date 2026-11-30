# Elo — Security Test Plan v3

Fase 8: endurecimento de Social Chat e notificações.

## Não publicar ainda
Estas regras continuam apenas em staging.

## Testes do Rules Playground
1. `get eloSocialChats/{chatExistente}` como membro -> ALLOW.
2. `get eloSocialChats/{chatExistente}` como não membro -> DENY.
3. `create eloSocialChats/{novoChat}` com `members=[meuCoupleId, friendCoupleId]` e amizade existente -> ALLOW.
4. `create eloSocialChats/{novoChat}` com terceiro casal que não está em `social.friends` -> DENY.
5. `update eloSocialChats/{chatExistente}` alterando apenas `updatedAt` -> ALLOW.
6. `update eloSocialChats/{chatExistente}` alterando `members` -> DENY.
7. `create eloSocialChats/{chat}/messages/{id}` com `senderCoupleId` igual ao casal autenticado -> ALLOW.
8. `create .../messages/{id}` com `senderCoupleId` de outro casal -> DENY.
9. `update .../messages/{id}` por usuário comum -> DENY.
10. `delete .../messages/{id}` por usuário comum -> DENY.
11. `update relationships/{id}/notifications/{id}` como destinatário mudando somente `read:true` -> esperado ALLOW.
12. Mesmo update alterando `title`, `body`, `recipientUid` ou `senderUid` -> DENY.

## Teste real depois do Playground
Sem alterar dados manualmente, abrir um chat social, enviar uma mensagem e confirmar que:
- o chat abre;
- a mensagem é enviada;
- o documento raiz atualiza `updatedAt/lastMessage`;
- a mensagem aparece no outro lado.

Ainda não endurecer `relationships/{id}` nem deleções de `moments/capsules` nesta fase, porque o fluxo `leaveElo` do cliente atual ainda depende de exclusão direta das subcoleções.
