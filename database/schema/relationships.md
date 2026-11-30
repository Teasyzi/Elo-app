# `relationships/{relationshipId}`

Documento principal do casal. O relacionamento de produção observado (`7501`) contém múltiplos domínios funcionais no mesmo documento, enquanto dados que crescem de forma independente já usam subcoleções.

## Campos de topo observados

| Campo | Tipo observado | Função | Observação |
|---|---|---|---|
| `createdAt` | number | Data/hora de criação. | Atualmente usa `Date.now()` na criação do cliente. |
| `relationshipStartDate` | string `YYYY-MM-DD` | Data do relacionamento. | Dado de negócio, não é timestamp técnico. |
| `relationshipStartDateUpdatedAt` | number | Momento da última alteração da data. | Técnico. |
| `users` | map | Estado de cada pessoa dentro do Elo. | Chave interna = UID. |
| `stats` | map | Estatísticas compartilhadas. | Ex.: `synergy`, `streak`, `lives`, `lastStreakDate`, `checkedInToday`, `streakVersion`. |
| `streak` | map | Estado consolidado da sequência. | Inclui `current`, `longest`, `lastCompletedDate`, `status`, `today` e recompensas em alguns fluxos. |
| `inventory` | array/map | Inventário compartilhado ou legado. | Requer revisão posterior para domínio da economia. |
| `quests` | map/estrutura | Estado das missões. | Chaves de estado combinam `questId` + UID em alguns fluxos. |
| `moodCheckins` | map | Humor de cada UID. | Chave interna = UID. |
| `achievements` | map | Conquistas desbloqueadas. | Chave = ID da conquista. |
| `dailyQuestion` | map | Pergunta e respostas do dia. | `answers` é indexado por UID. |
| `quickGame` | map | Estado da rodada do jogo rápido. | Inclui opções/escolhas/status. |
| `quickGameSequence` | number | Sequência da rodada. | Usado na geração de partidas. |
| `quickGameLastResult` | map | Resultado recente da rodada. | Inclui `seenBy` por UID. |
| `quickStats` | map | Estatísticas do jogo rápido. | Ex.: rodadas/matches. |
| `social` | map | Amizades e solicitações entre Elos. | Inclui listas/mapas de friends. |
| `messagesMigrated` | boolean | Marcador de migração do histórico de mensagens. | Legado; revisar após confirmação da limpeza. |
| `messages` | array/legado | Campo antigo do histórico de mensagens. | O cliente atual usa subcoleção `messages/`; não remover até migração final. |
| `logs` | legado | Histórico crescente antigo. | O runtime atual remove este campo quando encontrado. |

## `users.{uid}`

Campos observados no fluxo atual:

- `name`
- `photoUrl`
- `character`
- `checkedInToday`
- `lastCheckInDate`
- `typing`
- `lastSeen`
- `coins`
- `xp`
- campos de migração como `missionCoins` podem existir apenas em legados.

### `users.{uid}.character`

Estrutura observada para DiceBear inclui, entre outros:

- `provider`
- `style`
- `seed`
- `skinColor`
- `hairColor`
- `topVariant`
- `eyesVariant`
- `eyebrowsVariant`
- `mouthVariant`
- `facialHairVariant`
- `facialHairColor`
- `facialHairProbability`
- `accessoriesVariant`
- `accessoriesColor`
- `accessoriesProbability`
- `clothesVariant`
- `clothesColor`
- `clothesGraphicVariant`
- `clothesGraphicProbability`

## Subcoleções oficiais observadas

### `messages/{messageId}`
Chat do casal.

### `notifications/{notificationId}`
Notificações do casal.

### `moments/{momentId}`
Fotos/momentos do casal.

### `capsules/{capsuleId}`
Cápsulas do tempo.

## Observações de segurança

O documento principal é o maior ponto de risco do Elo porque vários domínios ainda escrevem diretamente no mesmo documento. A proteção definitiva deve limitar por campo/grupo; não é seguro tratar o relacionamento inteiro como livremente editável por qualquer membro.
