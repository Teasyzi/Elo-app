# Elo — Relationship Write Matrix v2

Status: AUDITORIA — não aplicar como regra de produção.

## Objetivo
Mapear as escritas reais que o cliente atual faz em `relationships/{relationshipId}` para que as próximas Firestore Rules sejam restritivas sem quebrar funcionalidades existentes.

## Campos/grupos observados no cliente

| Grupo | Escritas encontradas | Tipo de operação | Observação de segurança |
|---|---|---|---|
| `users.{uid}.name` | atualização do próprio perfil | update | deve ser limitada ao próprio UID |
| `users.{uid}.character` | atualização do próprio personagem | update | deve ser limitada ao próprio UID |
| `users.{uid}.photoUrl` | sincronização de foto | update | própria identidade; mídia ainda usa data URL em parte do fluxo |
| `users.{uid}.checkedInToday` | normalização/check-in | update/transaction | precisa permitir apenas transições válidas |
| `users.{uid}.lastCheckInDate` | normalização/check-in | update/transaction | precisa de validação de formato/transição |
| `users.{uid}.typing` | presença | update | próprio UID |
| `users.{uid}.lastSeen` | presença | update | próprio UID; idealmente validação de tipo/faixa |
| `users.{uid}.coins` | loja, pets, recompensas, migração | transaction/update | ALTO RISCO; não deve ser uma escrita livre |
| `users.{uid}.xp` | recompensa de missões | transaction | ALTO RISCO; alteração depende de fluxo específico |
| `quests.{stateKey}` | enviar/cancelar/aprovar/recusar missão | update/transaction | requer validação de transição e autoria |
| `stats.synergy` | incremento em mensagens | update | incremento do sistema; cliente ainda grava diretamente |
| `streak.*` | check-in e recompensas | transaction/update | ALTO RISCO; precisa de regras por transição |
| `pet` | adoção, incubação, cuidados, nome | transaction/update | ALTO RISCO; máquina de estados |
| `petActiveId` | troca do pet ativo | transaction | deve ser derivado de `petCollection` |
| `petCollection` | coleção de pets | transaction | ALTO RISCO; estado derivado |
| `petEggProposal` | proposta/cancelamento/aceitação | update/transaction | máquina de estados |
| `petEggInventory.*` | consumo/ganho de ovos | transaction | ALTO RISCO; saldo inventário |
| `petIncubator` | iniciar/cuidar/chocar | transaction | máquina de estados |
| `relationshipStartDate` | configuração da data | update | pode ser permitido a membro com validação de formato |
| `relationshipStartDateUpdatedAt` | timestamp da alteração | update | idealmente serverTimestamp/validação de tipo |
| `moodCheckins.{uid}` | humor diário | update | próprio UID; formato esperado |
| `achievements.{id}` | desbloqueio | update | ALTO RISCO; cliente atualmente grava diretamente |
| `dailyQuestion` | pergunta/respostas do dia | update | resposta do próprio UID; pergunta deve ser protegida |
| `quickGame` | criação/troca de rodada | transaction | máquina de estados |
| `quickGameLastResult` | resultado/visto | transaction/update | somente transições válidas |
| `social.friendRequests*` | pedidos de amizade | transaction | envolve dois relacionamentos; exige escrita atômica coerente |
| `social.friends*` | aceitar/recusar/remover amizade | transaction | envolve dois relacionamentos; exige validação cruzada |
| `messagesMigrated` | migração única de mensagens | update | legado; idealmente somente enquanto migração estiver ativa |
| `logs` | exclusão de legado | update/deleteField | manutenção/migração; não deve virar write livre |

## Observações críticas

1. O cliente ainda altera saldo (`coins`) e XP diretamente no documento do relacionamento. As Rules podem restringir bastante, mas não conseguem provar que uma recompensa legítima veio da lógica original do cliente. A proteção forte de economia deve migrar para uma operação confiável futuramente.
2. `social.*` faz transações cruzadas entre dois documentos de relacionamento. Não devemos fechar essas escritas antes de modelar exatamente o estado anterior e posterior.
3. `pet`, `streak`, `quests`, `quickGame` e `dailyQuestion` são máquinas de estado. O próximo desenho de Rules deve validar transições específicas, não apenas permitir/negá-las por membro.
4. `messagesMigrated` e `logs` são sinais de legado/migração e devem desaparecer da rotina normal quando a migração estiver concluída.

## Estratégia de endurecimento

### Nível 1 — seguro e compatível
- impedir que um membro escreva dados de identidade de outro usuário;
- impedir criação/alteração de chaves arbitrárias fora dos grupos conhecidos;
- proteger `relationshipStartDate`, `dailyQuestion.question`, `achievements`, `streak` e campos de identidade contra edição livre;
- preservar os fluxos atuais de chat, presença e humor.

### Nível 2 — transições
- `quests`: pending_approval -> completed/rejected/cancelled;
- `petEggProposal`: proposal -> accepted/cancelled;
- `petIncubator`: egg -> progress -> hatched;
- `quickGame`: open -> closed/result;
- `streak`: check-in e recompensa.

### Nível 3 — economia confiável
- `coins`/`xp` passam por uma operação confiável (backend/Worker) com validação de origem da recompensa.

