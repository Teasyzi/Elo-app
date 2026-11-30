# Elo — Plano de Segurança de `relationships/{id}` v2

Não publicar este arquivo como Rules. Ele descreve o próximo estágio.

## Situação atual
O documento principal do relacionamento é um agregador de estado do casal. O cliente atual escreve muitos grupos diretamente, portanto uma regra global do tipo `allow update: if relationshipMember(...)` é ampla demais, mas bloquear todo update quebra o aplicativo.

## Ordem recomendada

### 1. Congelar identidade
No mapa `users` do relacionamento, cada usuário só poderá alterar o próprio submapa. Campos de identidade e vínculo não podem ser trocados livremente.

### 2. Proteger estado sensível
Restringir por transição:
- `streak`
- `achievements`
- `dailyQuestion.question`
- `quickGame`
- `pet*`
- `inventory/economia`
- recompensas de `quests`

### 3. Preservar o que é seguro
Permitir explicitamente o que o cliente realmente precisa:
- `typing`
- `lastSeen`
- `character`
- `name`
- reação/presença de mensagens e momentos nas subcoleções
- `moodCheckins.{uid}`

### 4. Retirar migrações do runtime
Quando não houver mais dados legados, remover do cliente as rotinas que escrevem `messagesMigrated`, `logs`, normalizações antigas e migração de economia.

### 5. Só então endurecer economia
Para `coins`/`xp`, a proteção ideal é retirar a escrita arbitrária do cliente. As Rules continuam como segunda barreira, não como mecanismo de negócio principal.

## Regra de processo
Nenhuma Rule de produção deve ser publicada sem:
1. testes de leitura;
2. testes de create/update/delete;
3. teste do fluxo real no aplicativo;
4. confirmação de que o cliente atual não perdeu uma permissão legítima.
