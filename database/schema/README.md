# Elo Firestore — Schema V1 (documentação)

Este diretório descreve o **modelo lógico atual** identificado no código do Elo e confirmado visualmente no Firebase para o relacionamento de produção `7501`.

## Regra importante

Esta documentação **não cria nem altera `schemaVersion` no Firestore**. Ela é uma especificação do estado atual antes da introdução de uma versão formal de schema.

## Coleções de primeiro nível

- `admins/{uid}` — autorização administrativa.
- `userProfiles/{uid}` — perfil/configurações do usuário e tokens.
- `relationships/{relationshipId}` — estado principal do casal.
- `eloSocialChats/{chatId}` — chats entre casais amigos.
- `eloInvites/{code}` — convite mínimo para ingresso em um Elo.

### Legado identificado

- `users/{uid}` — estrutura antiga; o cliente atual não a usa como fonte principal.
- `artifacts/{id}` — sem uso identificado no runtime atual; forte candidato a limpeza após validação final.

## Convenções

- `{uid}` = Firebase Authentication UID.
- `{relationshipId}` = ID/código do relacionamento. No cliente atual aparece principalmente como `coupleId`; no banco de `userProfiles` este é o nome do campo atual.
- Datas de negócio como `relationshipStartDate` podem ser strings `YYYY-MM-DD`.
- Instantes técnicos continuam sendo, neste momento, números `Date.now()` e/ou `serverTimestamp()` dependendo do fluxo. A padronização será feita em fase própria, sem migração automática agora.

## Política

Nada descrito aqui deve ser apagado ou renomeado no banco real apenas com base neste documento. Cada mudança futura deve ter uma migração registrada em `database/migrations/`.
