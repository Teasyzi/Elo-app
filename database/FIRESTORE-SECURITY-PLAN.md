# Elo — Fase 3: Segurança do Firestore

## Status

Esta pasta contém uma **regra de staging**, não uma regra pronta para publicação.
A regra atualmente publicada no Firebase continua sendo a permissiva copiada do Console.

## Descoberta crítica

O fluxo atual de `joinElo()` lê `relationships/{code}` antes de o usuário virar membro. Como o documento do relacionamento contém dados privados do casal, não devemos simplesmente publicar uma regra que permita qualquer usuário autenticado ler `relationships/{id}`.

### Solução prevista

1. Criar uma coleção pública/limitada `eloInvites/{code}` contendo somente metadados mínimos, por exemplo:
   - `relationshipId`
   - `active`
   - `createdAt`
2. Alterar `joinElo()` para consultar `eloInvites/{code}` em vez de ler o relacionamento completo.
3. Permitir que o novo usuário faça apenas a inclusão do próprio UID no relacionamento quando o relacionamento tiver uma única pessoa.
4. Depois de entrar, gravar `userProfiles/{uid}.coupleId`.
5. Passar a permitir leitura do relacionamento somente a membros e administradores.

## O que a regra staging já cobre

- `userProfiles/{uid}`: usuário próprio ou administrador.
- `fcmTokens`: usuário próprio ou administrador.
- `relationships`: membros/administradores.
- `messages`: membro; criação exige `senderId == request.auth.uid`; exclusão é do próprio autor.
- `moments`: membros/administradores; criação exige `senderId` do usuário autenticado.
- `notifications`: membros/administradores; criação exige `senderUid` do usuário autenticado.
- `capsules`: membros/administradores; criação exige `createdBy` do usuário autenticado.
- `eloSocialChats`: somente membros dos Elos presentes em `members`.
- `users` e `artifacts`: bloqueados.
- demais caminhos: bloqueados.

## Limitação conhecida

O documento principal de `relationships` ainda recebe muitas escritas client-side. A regra staging controla o perímetro de acesso, mas ainda não faz validação granular de todos os campos de economia, streak, XP etc. Essa será uma etapa posterior, depois de estabilizar o fluxo de convite e identificar todas as mutações legítimas.

## Regra de ouro

Não publicar `firestore.rules.staging` ainda.


## Fase 4

Foi introduzida a coleção `eloInvites` para desacoplar o código de convite do documento privado `relationships/{code}`. A regra de produção continua intocada; a candidata intermediária está em `firestore.rules.invites-staging`.

## Correção do Rules Playground (Fase 6)

A função `relationshipMember()` foi ajustada para não acessar `data.users[uid]` diretamente quando o UID não existe no mapa. Isso evita o erro `Property <uid> is undefined on object` e permite que usuários externos recebam `deny` normalmente.
