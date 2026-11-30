# Elo — Security Readiness v1

## Status
NÃO PUBLICAR. Este documento registra o bloqueio atual para promoção das Rules de staging para produção.

## Conclusão
A base de autorização já está correta para leitura do relacionamento, acesso ao próprio perfil, convites e bloqueio das coleções legadas. Porém o cliente atual ainda realiza muitas escritas de negócio diretamente em `relationships/{relationshipId}`.

## Operações que ainda precisam de tratamento específico

### Identidade/presença — candidato a permitir por campo
- `users.{uid}.name`
- `users.{uid}.character`
- `users.{uid}.photoUrl`
- `users.{uid}.typing`
- `users.{uid}.lastSeen`
- `moodCheckins.{uid}`
- `relationshipStartDate` / `relationshipStartDateUpdatedAt`

### Estado de negócio — ainda não publicar com bloqueio simples
- `stats.synergy`
- `stats.streak`
- `stats.checkedInToday`
- `stats.lastStreakDate`
- `streak.*`
- `quests.*`
- `achievements.*`
- `dailyQuestion.*`
- `quickGame.*`
- `quickStats.*`
- `pet*`
- `petEgg*`
- `petIncubator`
- `petCollection`
- `inventory`
- `users.*.coins`
- `users.*.xp`
- `social.*`

## Bloqueadores encontrados no cliente atual
1. O setup inicial executa migrações/correções automaticamente no snapshot do relacionamento, incluindo `logs`, `checkedInToday`, `lastCheckInDate`, `streak` e economia.
2. O social grava `social.*` diretamente no documento do relacionamento.
3. A economia altera moedas/XP diretamente do cliente.
4. O fluxo de saída pode apagar o documento do relacionamento e suas subcoleções diretamente do cliente.
5. Mensagens possuem caminhos de migração que ainda escrevem `messagesMigrated` no documento pai.

## Decisão
Não endurecer `relationships/{id}` por completo ainda. Primeiro remover ou isolar migrações automáticas e criar regras específicas para os grupos de negócio.

## Critério para produção
Só promover as Rules quando cada escrita real do cliente estiver coberta por uma permissão específica e todos os fluxos principais tiverem sido testados no aplicativo.
