# `relationships/{relationshipId}/moments/{momentId}`

## Campos observados no cliente atual

- `url`
- `caption`
- `timestamp`
- `senderId`
- `bytes`
- `reactions` (subsequente, indexado por UID)

## Ponto técnico a corrigir futuramente

O cliente atual grava `url` com `data:image/...;base64,...` em alguns fluxos. Isso é candidato a migração para R2, mantendo apenas a referência da mídia no Firestore.

## Segurança desejada

- criação somente por membro;
- `senderId` = UID autenticado;
- reação somente no próprio índice de reação;
- alteração/exclusão limitada ao autor/admin conforme política final.
