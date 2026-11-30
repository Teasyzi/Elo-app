# `eloInvites/{code}`

Convite mínimo usado para conectar um usuário a um Elo sem expor diretamente o documento completo do relacionamento.

## Campos atuais

- `relationshipId` — string
- `createdBy` — UID do criador
- `status` — `open` / `closed`
- `createdAt` — timestamp
- `joinedBy` — UID de quem entrou, quando fechado
- `joinedAt` — timestamp, quando fechado

## Segurança desejada

- leitura pública/anônima não é permitida;
- usuário autenticado pode consultar o convite para tentar entrar;
- o vínculo efetivo deve ser validado em operação atômica;
- convite fechado não deve aceitar nova entrada.
