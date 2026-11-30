# Elo — Fase 31: Security Readiness V1

Data: 2026-10-07
Base: `Elo-organizado-fase30-login-ux`
Status: **AUDITORIA / NÃO PUBLICAR RULES**

## Objetivo

Consolidar o mapa real de escrita do cliente após a validação funcional da Fase 30 e preparar uma base correta para o próximo endurecimento do Firestore.

Nenhuma regra de produção foi alterada por esta fase e nenhum dado do Firebase foi modificado.

## 1. Resultado da Fase 30

A versão testada no Android continua funcional em:

- autenticação Google;
- relacionamento e perfil;
- chat e mensagens históricas;
- envio/recebimento de mídia;
- navegação das telas principais.

O login Google ficou um pouco mais rápido após a otimização do caminho de inicialização.

## 2. Achados críticos do código atual

### 2.1 `relationships/{id}` ainda é o maior ponto de risco

O cliente ainda escreve diretamente no documento principal em vários domínios:

- identidade/presença;
- check-in e streak;
- quests;
- dailyQuestion;
- quickGame / quickGameLastResult / quickStats;
- achievements;
- economia (`coins`/`xp`/inventory);
- relacionamento/social;
- data do relacionamento;
- marcadores de migração/legado.

Conclusão: não é seguro substituir o `allow read, write: if request.auth != null` por um `allow update` amplo e aparentemente restritivo sem mapear as transições de cada domínio.

### 2.2 Economia continua client-side

O código usa transações do cliente para reduzir/aumentar `users.{uid}.coins` e alterar XP/recompensas.

As Rules podem reduzir muito o abuso, mas não conseguem provar que uma recompensa nasceu de uma lógica confiável fora do cliente.

Conclusão: proteção forte de economia depende de uma operação confiável futura (backend/Worker/Cloud Function, conforme arquitetura escolhida). Não bloquear a compatibilidade atual sem um plano de migração.

### 2.3 O contrato antigo de mensagens está incompleto

O cliente não envia apenas `type=text`.

Tipos observados:

- `text`
- `audio`
- `image`
- `file`
- `gift`
- `voucher`
- `special`

Também existem campos de mídia, resposta, leitura e estado, como `replyTo`, `mediaKey`, `mediaUrl`, `mimeType`, `mediaSize`, `duration`, `fileName`, `mediaBatchId`, `mediaBatchIndex`, `mediaBatchCount`, `gift`, `voucher`, `reactions`, `readBy`, `pinned`, `favorites`, `heardBy` e `edited`.

Conclusão: o candidato de Rules que aceitava apenas texto quebraria funcionalidades legítimas. O próximo contrato de mensagens deve validar por tipo.

### 2.4 Momentos usam mídia no documento

O cliente ainda cria `moments/{id}` com `url` baseado em data URL comprimida e metadado `bytes`.

Isso continua tecnicamente compatível com a versão atual, mas a arquitetura de longo prazo continua apontando para R2 com somente referência/metadados no Firestore.

Conclusão: manter compatível agora; migrar mídia depois da estabilização.

### 2.5 Convite + vínculo usam batch

O ingresso em um Elo atualiza atomicamente:

- `relationships/{id}.users.{uid}`;
- `userProfiles/{uid}.coupleId`;
- fechamento do `eloInvites/{id}`.

Conclusão: as Rules precisam validar o estado conjunto com `getAfter()`; uma regra isolada em apenas um dos documentos pode quebrar o fluxo ou deixar brechas.

### 2.6 Saída do Elo ainda precisa ser considerada

O cliente contém fluxo que exclui o relacionamento e atualiza o perfil do usuário para `coupleId: null`.

Conclusão: um candidato que simplesmente bloqueie `delete` em `relationships/{id}` é incompatível com o fluxo atual de saída. A operação deve ser modelada explicitamente antes do endurecimento definitivo.

### 2.7 Social usa dois relacionamentos

O cliente cria/atualiza `eloSocialChats/{chatId}` com dois `coupleId`s e grava mensagens com `senderCoupleId`.

Conclusão: a segurança precisa verificar associação e amizade, não apenas autenticação.

### 2.8 Pets estão aposentados do runtime

A busca estática da Fase 30 não encontrou operações atuais de `pet`, `petCollection`, `petEggInventory`, `petEggProposal`, `petIncubator` ou `petActiveId` em `app.js`.

Há apenas um item de loja chamado `Pétalas`, que não é uma estrutura do sistema de Pets.

Conclusão: documentos de segurança anteriores que ainda listam campos `pet*` como escrita ativa precisam ser considerados **históricos/obsoletos**. Não devem orientar as Rules atuais.

## 3. Mapa de contratos por prioridade

### Nível 1 — pode endurecer primeiro

- `admins/{uid}`: leitura própria/admin, escrita bloqueada para cliente;
- `userProfiles/{uid}` e `fcmTokens`: somente proprietário/admin, com campos fechados;
- `eloInvites/{code}`: fluxo atômico de aberto -> fechado;
- `notifications`: destinatário só altera `read`;
- `relationships/{id}` leitura: somente membro/admin;
- mensagens: contrato por tipo + autoria;
- momentos: criação por autor + reações próprias;
- cápsulas: criação por autor, atualização ainda temporária até contrato de estado.

### Nível 2 — transições de estado

Modelar especificamente:

- check-in/streak;
- quests;
- dailyQuestion;
- quickGame;
- quickGameLastResult;
- achievements;
- social.friendRequests*;
- social.friends*.

### Nível 3 — economia confiável

Migrar `coins`, `xp` e compras/recompensas para uma operação confiável antes do bloqueio definitivo de edição client-side.

## 4. Divergência encontrada nos documentos anteriores

Os documentos `RELATIONSHIP-WRITE-MATRIX-V2.md`, `RELATIONSHIP-FIELD-MAP.json` e o antigo candidate de produção ainda mencionam Pets como parte do runtime ativo.

Isso não reflete a Fase 30, na qual a funcionalidade Pets foi aposentada.

Esses documentos devem permanecer como histórico, mas não como fonte normativa. A nova fonte normativa desta fase é o mapa V3 anexado.

## 5. Estado de Rules

`database/firestore.rules` continua deliberadamente com a baseline permissiva observada no Firebase Console:

```text
allow read, write: if request.auth != null;
```

A Fase 31 **não publica** o candidato de produção e não altera o Firebase real.

## 6. Próxima etapa

A próxima fase deve transformar este mapa em um ruleset de staging compatível, começando por Nível 1 e cobrindo testes positivos/negativos em uma conta/relacionamento de teste.

Critério de avanço: nenhuma funcionalidade principal legítima pode depender de uma permissão genérica ampla para funcionar.
