# Elo — Organização Fase 9

## Objetivo

Endurecer Rules de staging nas áreas em que o cliente já possui operações bem conhecidas, sem publicar nem alterar dados do Firebase.

## Alterações desta fase

- `userProfiles/{uid}`: updates passam a usar uma lista de campos permitidos; `coupleId` possui transições específicas.
- `relationships/{id}/messages/{messageId}`: update livre foi substituído por ações explícitas: edição de texto, pin, reação própria, favorito próprio, heardBy próprio, abertura de presente e transições de voucher.
- `relationships/{id}/moments/{momentId}`: update limitado à reação própria.
- Exclusão de momentos continua temporariamente compatível com `Sair do Elo`.
- Regras de produção continuam intocadas.

## Não publicado

O arquivo `database/firestore.rules.security-staging-v4` é somente candidato de teste.

## Próxima etapa

Endurecer `relationships/{id}` por grupos de campos, após revisar os writes de Coins/XP, streak, pets, quests, inventory e social.
