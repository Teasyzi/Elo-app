# Elo — Relationship Write Contract V1

## Objetivo

Este documento define o contrato de escrita do cliente para `relationships/{relationshipId}` antes do endurecimento final das Firestore Rules.

A meta é separar o que o usuário controla diretamente do que representa estado de jogo/economia e, portanto, precisa de validação mais forte.

## Grupos de escrita observados no cliente

### A. Identidade e presença — baixo risco relativo

Caminho-base: `relationships/{relationshipId}`

Campos observados:
- `users.{uid}.name`
- `users.{uid}.character`
- `users.{uid}.photoUrl`
- `users.{uid}.typing`
- `users.{uid}.lastSeen`
- `moodCheckins.{uid}`

Intenção:
- usuário autenticado pode alterar apenas a própria entrada;
- não pode alterar a entrada do parceiro;
- `name`, `character` e `photoUrl` devem ser limitados a campos do próprio usuário;
- presença (`typing`, `lastSeen`) deve continuar no cliente para tempo real.

### B. Estado diário do relacionamento — risco médio

Campos observados:
- `relationshipStartDate`
- `relationshipStartDateUpdatedAt`
- `dailyQuestion.*`
- `quickGame.*`
- `quickGameLastResult.*`
- `quickStats.*`

Intenção:
- preservar o funcionamento atual durante a transição;
- separar depois em operações específicas ou validação por estado anterior;
- não permitir alteração arbitrária de campos administrativos ou de outro usuário.

### C. Missões — risco alto

Campos observados:
- `quests.*`

Operações observadas:
- marcar missão como `pending_approval`;
- remover um estado pendente;
- aprovar (`completed`) e conceder Coins/XP;
- recusar (`rejected`).

Risco:
- o cliente atualmente participa da decisão que gera recompensa.

Diretriz:
- inicialmente validar transições (`pending_approval -> completed/rejected`);
- numa fase posterior, mover a concessão de recompensa para uma camada confiável.

### D. Economia — crítico

Campos observados:
- `users.{uid}.coins`
- `users.{uid}.xp`
- `inventory`
- `stats.coins` (somente legado/migração)
- `users.{uid}.missionCoins` (somente legado/migração)

Risco:
- alteração direta pelo cliente pode ser manipulada se a regra permitir escrita livre.

Diretriz:
- não tratar `coins`/`xp` como campo editável comum;
- manter compatibilidade temporária apenas para fluxos atuais comprovados;
- migrar recompensas e compras para operações confiáveis antes do bloqueio definitivo.


### F. Social entre Elos — alto risco

Campos observados:
- `social.friends.*`
- `social.friendRequestsIncoming.*`
- `social.friendRequestsOutgoing.*`

Além do documento:
- `eloSocialChats/{chatId}`
- `eloSocialChats/{chatId}/messages/{messageId}`

Diretriz:
- apenas os dois relacionamentos envolvidos podem participar;
- não aceitar mudança arbitrária de `members` do chat;
- mensagem deve ser vinculada ao `senderCoupleId` real.

### G. Notificações — médio/baixo risco

Subcoleção:
`relationships/{relationshipId}/notifications/{notificationId}`

Operação permitida ao destinatário:
- alterar somente `read` de `false` para `true`.

Demais campos (`title`, `body`, `senderUid`, `recipientUid`, timestamps etc.) devem ser imutáveis para usuários comuns.

### H. Conteúdo do casal

Subcoleções:
- `messages/{messageId}`
- `moments/{momentId}`
- `capsules/{capsuleId}`

Diretriz:
- mensagens: autoria por `senderId` e alterações somente em campos explicitamente permitidos;
- moments: criação pelo autor e reações pelo próprio usuário;
- capsules: criação pelo autor e atualização somente nas transições necessárias.

## Campos legados identificados

- `logs`
- `stats.coins`
- `users.{uid}.missionCoins`
- `messagesMigrated`

Esses campos não devem ser usados como API normal do aplicativo moderno.

## Regra de transição

Enquanto as migrações antigas ainda existirem no cliente, o ruleset definitivo não deve ser publicado com bloqueios que impeçam essas migrações. Primeiro isolamos/removemos as migrações; depois endurecemos os campos críticos.
