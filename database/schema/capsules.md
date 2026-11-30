# `relationships/{relationshipId}/capsules/{capsuleId}`

## Campos observados

- `title`
- `message`
- `openAt`
- `createdAt`
- `createdBy`

## Segurança desejada

- criação somente por membro;
- `createdBy` deve ser o UID autenticado;
- não permitir que outro usuário reescreva arbitrariamente conteúdo já selado;
- leitura somente por membros do relacionamento;
- abertura deve ser controlada pelo `openAt` no cliente e, quando necessário, reforçada em regra/operação específica.
