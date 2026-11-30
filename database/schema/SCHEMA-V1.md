# Elo Firestore — Schema V1

## Status

**Draft controlado — ainda não aplicado ao Firebase.**

A V1 é uma especificação do modelo atual, não um comando de migração.

## Modelo

```text
Firebase Authentication
        │
        ▼
userProfiles/{uid}
        │
        └── coupleId
                │
                ▼
relationships/{relationshipId}
        │
        ├── users.{uid}
        ├── stats
        ├── streak
        ├── quests
        ├── inventory
        ├── achievements
        ├── dailyQuestion
        ├── quickGame / quickStats
        ├── social
        │
        ├── messages/{messageId}
        ├── notifications/{notificationId}
        ├── moments/{momentId}
        └── capsules/{capsuleId}

userProfiles/{uid}/fcmTokens/{tokenId}

eloInvites/{code}

eloSocialChats/{chatId}
└── messages/{messageId}

admins/{uid}
```

## Fonte de verdade do vínculo

No cliente atual, `userProfiles/{uid}.coupleId` é a referência principal ao relacionamento. O campo `relationshipId` encontrado na coleção legada `users/{uid}` não deve ser usado para novos fluxos.

## O que NÃO fazer nesta versão

- não gravar `schemaVersion` no relacionamento ainda;
- não renomear `coupleId` em massa;
- não apagar `users`;
- não apagar `artifacts`;
- não remover campos legados sem migração registrada;
- não ativar regras de produção apenas por existir este documento.

## Próximo marco

Definir o contrato de cada domínio de escrita (economia, quests, streak, social) e então criar a V1 final das Rules baseada neste schema. A implementação Pet V1 foi retirada do runtime e permanece apenas no backup histórico.
