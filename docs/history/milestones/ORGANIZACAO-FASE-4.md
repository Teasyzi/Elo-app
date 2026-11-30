# Organização — Fase 4

## Objetivo

Remover a dependência de leitura pública de `relationships/{code}` durante o ingresso por código, preparando o terreno para Rules member-only.

## Alterações de código

- `createElo()` agora cria `relationships/{code}`, `eloInvites/{code}` e o `userProfiles/{uid}` em um único batch.
- `getNewEloCode()` verifica tanto `relationships` quanto `eloInvites`.
- `joinElo()` lê primeiro `eloInvites/{code}` e não faz mais `getDoc()` do relacionamento antes da tentativa de entrada.
- `joinElo()` atualiza o relacionamento e o próprio perfil em batch.
- `ensureEloInvite()` permite que um membro atual recrie um convite ausente após uma migração antiga.
- `saveUserProfile()` passa `updatedAt` para `serverTimestamp()`.

## Segurança

A regra atual do projeto continua permissiva e não foi substituída.

A nova regra está em:

`database/firestore.rules.invites-staging`

Ela ainda é uma etapa intermediária: membros podem atualizar o documento principal do relacionamento de forma ampla enquanto terminamos a auditoria de campos/escritas.

## Testes obrigatórios antes de publicar Rules

1. Login de usuário existente.
2. Criação de Elo novo.
3. Geração/abertura de convite.
4. Entrada do segundo usuário.
5. Reentrada de usuário que já pertence ao Elo.
6. Chat.
7. Momentos.
8. Notificações.
9. Cápsulas.
10. Social.

## Não fazer ainda

- não publicar `firestore.rules.invites-staging`;
- não apagar coleções antigas;
- não alterar dados manualmente no Firestore.
