# Elo — Relationship Security v2

## Objetivo

Corrigir e endurecer a candidata de segurança do documento `relationships/{relationshipId}` sem alterar o comportamento da aplicação.

## Correção desta versão

A v1 assumia que `moodCheckins/{uid}` já existia no documento. No primeiro registro de humor de um usuário isso pode não ser verdade, e uma Rule que tenta acessar diretamente o campo inexistente pode falhar na avaliação.

A v2 trata esse caso explicitamente: o próprio usuário pode criar/atualizar somente o seu item de `moodCheckins`, mantendo os demais itens intactos.

## Escopo

- `users.{uid}`: `name`, `character`, `photoUrl`, `typing`, `lastSeen`.
- `moodCheckins.{uid}`: `mood`, `date`, `updatedAt`, inclusive no primeiro registro.
- `relationshipStartDate` e `relationshipStartDateUpdatedAt`.
- Outros grupos do relationship continuam fora desta versão para não quebrar economia, quests, streak e jogos.

## Não publicar ainda

Esta é uma candidata de staging. A validação completa das atualizações depende de um estado anterior real; o Rules Playground que foi usado nesta auditoria não reproduz esse estado de forma suficiente para validar todos os cenários de `resource.data`/`request.resource.data`.

## Próxima validação

1. Confirmar no código que essas são as únicas mutações legítimas de perfil/presença/humor/data.
2. Validar a Rule com estado anterior real usando um ambiente de teste controlado.
3. Só então integrar o bloco à regra de produção.
