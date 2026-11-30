# `relationships/{relationshipId}/notifications/{notificationId}`

## Estrutura observada no Firestore

- `body`
- `createdAt`
- `data`
  - `senderName`
  - `senderPhotoUrl`
- `notificationCategory`
- `pushSentAt`
- `pushStatus`
- `read`
- `recipientUid`
- `senderName`
- `senderPhotoUrl`
- `senderUid`
- `title`

## Observações

Há duplicação proposital/legada de `senderName` e `senderPhotoUrl` no topo e dentro de `data`. Não remover até o payload do Worker/FCM ser revisado em sua etapa própria.

## Segurança desejada

- leitura: somente membros autorizados do relacionamento;
- marcar `read=true`: somente `recipientUid`;
- conteúdo da notificação não deve ser editável pelo destinatário;
- criação idealmente deriva de uma operação autorizada do aplicativo/backend.

`pushStatus: "no_token"` é um assunto de FCM/registro de token e será tratado em auditoria própria, não nesta fase de schema.
