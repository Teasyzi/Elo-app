# Fase 22 — Compatibilidade Rules × Runtime

## Decisão
**Não publicar ainda a candidate de produção da Fase 21.**

A auditoria cruzando o `app.js` atual com `database/firestore.rules.production-candidate-v1` encontrou operações legítimas do runtime que seriam bloqueadas pela candidate atual. Isso é esperado nesta fase; o objetivo agora é corrigir a cobertura antes da publicação.

## Impactos confirmados

### 1. `stats.synergy`
O chat atual incrementa `relationships/{id}.stats.synergy` após envio de mensagens. A candidate de Fase 21 não autoriza essa atualização. Publicar sem ajustar/refatorar isso faria a sinergia parar de atualizar.

### 2. Social embutido no relacionamento
O runtime atual atualiza campos como:
- `social.displayName`
- `social.code`
- `social.createdAt`
- `social.enabled`
- `social.friends`
- `social.friendRequestsIncoming`
- `social.friendRequestsOutgoing`

A candidate atual bloquearia essas operações para membros comuns.

### 3. Jogo rápido
O runtime altera `quickGame`, `quickStats` e `quickGameLastResult.seenBy.{uid}`. Apenas o último tem uma regra conceitualmente próxima de ser liberada; os demais ainda precisam de contrato por transição.

### 4. Pergunta diária
O runtime atualiza `dailyQuestion.question` e `dailyQuestion.answers.{uid}`. Isso precisa de uma regra específica que permita a resposta do próprio usuário sem permitir que um usuário apague/altere a resposta do parceiro.

### 5. Conquistas
`achievements.{id}` é escrito pelo cliente. Uma regra que simplesmente permita ao membro escrever `achievements` permitiria desbloqueios arbitrários; por isso deve permanecer bloqueado até termos uma validação de estado/recompensa.

### 6. Pets
O runtime usa `runTransaction()` para alterar saldo + inventário + proposta + incubadora + coleção de pets. Esse fluxo exige regras de transição e validação de estado anterior/futuro; não deve ser liberado como `member update`.

### 7. Encerramento do relacionamento
`leaveElo()` apaga o relacionamento e limpa `userProfiles/{uid}.coupleId`. A candidate bloqueia `delete` do relacionamento. Antes da publicação, esse fluxo precisa ser redesenhado para um encerramento seguro.

## O que já está pronto
- `userProfiles/{uid}`: contrato básico de propriedade.
- `fcmTokens`: propriedade do próprio usuário.
- `eloInvites`: contrato de convite.
- `messages`: autoria e mudanças limitadas.
- `notifications`: destinatário só pode marcar `read=true`.
- `moments`: autoria/reação separadas, com delete ainda temporário.
- `eloSocialChats`: membros e mensagens já têm uma base restrita.

## Próxima decisão arquitetural
Antes de gerar outra Rule de produção, separar as escritas de `relationships` em três grupos:

1. **Self-service** — perfil/presença/humor.
2. **State transitions** — streak, quests, pets, quickGame, dailyQuestion, achievements.
3. **Economy** — coins, xp, inventory.

O grupo 2 pode continuar no cliente inicialmente, mas precisa de regras específicas por transição. O grupo 3 deve ser tratado como uma etapa de segurança mais forte e, idealmente, passar a operações confiáveis fora do cliente.

## Regra de ouro
Nenhuma publicação destrutiva de Rules enquanto houver uma operação legítima do runtime sem contrato explícito.
