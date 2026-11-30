# Social / `eloSocialChats`

## `relationships/{relationshipId}.social`

Estado das amizades entre Elos, incluindo estruturas observadas como:

- `friends`
- `friendRequestsIncoming`
- `friendRequestsOutgoing`

As chaves são `relationshipId` de outros casais.

## `eloSocialChats/{chatId}`

ID determinístico observado:

`[relationshipId, friendId].sort().join('__')`

Campos principais observados:

- `members` — array com os dois `relationshipId`.
- `updatedAt` — instante da última alteração.
- `lastMessage` — prévia curta da última mensagem.

## `eloSocialChats/{chatId}/messages/{messageId}`

Campos observados pelo cliente:

- `senderCoupleId`
- `senderName`
- `text`
- `timestamp`
- `forwarded`
- `sourceType`

## Segurança desejada

- somente os dois relacionamentos presentes em `members` podem acessar o chat;
- criação de mensagem deve exigir `senderCoupleId` igual ao relacionamento autenticado;
- identidade/membros do chat não devem ser trocáveis arbitrariamente pelo cliente.
