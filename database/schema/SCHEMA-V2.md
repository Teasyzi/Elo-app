# Elo Firestore — Schema V2 (formalização do Schema 4)

O Schema 4 representa o modelo moderno do Elo identificado durante a auditoria.

## Coleções de primeiro nível
- `admins/{uid}`
- `userProfiles/{uid}`
- `relationships/{relationshipId}`
- `eloInvites/{relationshipId}`
- `eloSocialChats/{chatId}`

## Legado
- `users/{uid}` — legado, não usado pelo runtime atual.
- `artifacts/*` — candidato a remoção após confirmação.

## Relationship principal
`relationships/{relationshipId}` mantém o estado do casal e subestruturas de jogo/social.

Subcoleções atuais:
- `messages/{messageId}`
- `notifications/{notificationId}`
- `moments/{momentId}`
- `capsules/{capsuleId}`

## Identidade
`userProfiles/{uid}.coupleId` é a referência atual utilizada pelo runtime.
`users/{uid}.relationshipId` é legado.

## Versionamento
`relationships/{relationshipId}.schemaVersion = 4` identifica explicitamente o modelo moderno.
Novos relacionamentos já nascem com Schema 4.

## Regra operacional
Um relacionamento com Schema 4 não deve executar migrações de dados antigas apenas por abrir o aplicativo.
