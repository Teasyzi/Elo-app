# Elo — Relationship Security v1

## Objetivo

Aplicar o primeiro nível de segurança ao documento `relationships/{relationshipId}` sem tentar resolver economia, quests ou streak nesta etapa.

## Escopo protegido

### Perfil/presença do próprio usuário

Permitir somente alterações dentro de:

- `users.{request.auth.uid}.name`
- `users.{request.auth.uid}.character`
- `users.{request.auth.uid}.photoUrl`
- `users.{request.auth.uid}.typing`
- `users.{request.auth.uid}.lastSeen`

A operação não pode alterar o mapa do outro usuário na mesma gravação.

### Humor

Permitir somente o próprio item de:

- `moodCheckins.{request.auth.uid}.mood`
- `moodCheckins.{request.auth.uid}.date`
- `moodCheckins.{request.auth.uid}.updatedAt`

### Data do relacionamento

Permitir somente:

- `relationshipStartDate`
- `relationshipStartDateUpdatedAt`

## Deliberadamente bloqueado nesta versão

- Coins
- XP
- Inventory
- Quests
- Streak
- Stats de progresso/economia
- Achievements
- QuickGame
- Social

Esses campos continuam sendo escritos pelo cliente atual e precisam de uma etapa própria de refatoração/validação antes de serem protegidos de forma rígida.

## Observação sobre o teste

O Firebase documenta `resource.data` como o documento existente e `request.resource.data` como o estado futuro. `diff().affectedKeys()` é a forma recomendada para limitar quais campos mudaram. Este arquivo é uma candidata de staging; não substituir a Rule de produção até que as operações reais estejam cobertas por testes adequados.
