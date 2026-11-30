# Elo — Ordem de Implementação das Rules Finais

## 1. Recursos independentes

Endurecer primeiro:
- `userProfiles/{uid}`
- `userProfiles/{uid}/fcmTokens/{tokenId}`
- `admins/{uid}`
- `eloInvites/{inviteId}`
- `notifications/{notificationId}`

## 2. Conteúdo com autoria clara

Depois:
- `relationships/{id}/messages/{messageId}`
- `relationships/{id}/moments/{momentId}`
- `relationships/{id}/capsules/{capsuleId}`
- `eloSocialChats/{chatId}/messages/{messageId}`

## 3. Relationship — identidade/presença

Proteger por usuário:
- nome
- personagem
- foto
- typing
- lastSeen
- moodCheckins

## 4. Relationship — máquinas de estado

Implementar verificações de transição para:
- quests
- streak
- quickGame
- dailyQuestion
- achievements

## 5. Economia

Somente depois:
- coins
- XP
- inventory

A economia deve deixar de depender de escrita livre do cliente antes de receber bloqueio definitivo.

## 6. Remoção de legado

Somente após as etapas anteriores:
- `users/*`
- `artifacts/*`
- relações de teste confirmadas
- campos legados no relationship
- scripts de migração antigos
