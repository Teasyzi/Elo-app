# Elo — Fase 32: Firestore Security Nível 1 / Staging

Data: 2026-10-07
Base: `Elo-organizado-fase31-security-audit`
Status: **STAGING / NÃO PUBLICAR EM PRODUÇÃO**

## Objetivo

Testar o primeiro endurecimento do Firestore sem alterar o ruleset ativo e sem modificar dados reais.

O arquivo `database/firestore.rules` permanece com a baseline permissiva usada em produção durante a auditoria.

## Candidato de staging

`database/rules-history/firestore.rules.security-staging-v5`

Este candidato parte do contrato de produção V1 já auditado e mantém o deny-by-default para caminhos desconhecidos.

## Escopo desta fase

- `admins/{uid}`: leitura própria/admin; cliente não escreve.
- `userProfiles/{uid}`: leitura própria/admin e atualização limitada a campos conhecidos.
- `userProfiles/{uid}/fcmTokens/{tokenId}`: CRUD somente do proprietário/admin.
- `eloInvites/{code}`: leitura de convite aberto; criação/fechamento com vínculo previsto.
- `relationships/{id}`: leitura somente para membro/admin; criação e entrada controladas; atualização sensível limitada aos contratos já definidos.
- `messages`: autoria no create e atualizações por ação.
- `moments`: autoria no create e reação própria.
- `notifications`: destinatário só pode marcar `read`.
- `capsules`: criação por autor; atualização/exclusão ainda temporárias nesta fase.
- `eloSocialChats`: acesso condicionado ao relacionamento social.
- `users` e `artifacts`: bloqueados.
- demais caminhos: bloqueados.

## Importante

O candidato não deve ser colado no editor de produção. Use-o somente para testes no Rules Playground/ambiente de teste controlado.

As operações state-dependent que dependem de `resource.data`, `getAfter()` ou transações de múltiplos documentos não devem ser consideradas validadas por um único teste superficial do Playground.

## Critério para avançar

1. Leitura de relacionamento: membro permitido / externo negado.
2. Perfil: próprio permitido / outro negado.
3. Token FCM: dono permitido / outro negado.
4. Notification: destinatário marca `read` / alterações de conteúdo negadas.
5. Message create: autor permitido / sender forjado negado.
6. Moment create: autor permitido / sender forjado negado.
7. Legacy: `users/*` e `artifacts/*` negados.
8. Não aparecer nenhuma permissão genérica para caminhos desconhecidos.

A validação do fluxo de convite e das transições complexas será feita separadamente.
