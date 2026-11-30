# Elo — Fase 21: Rules Candidate V1

Esta versão consolida as regras de segurança já testadas e prepara o endurecimento do relacionamento por campo.

## NÃO publicar ainda

Este arquivo é candidato. `database/firestore.rules` continua sendo o ruleset de produção atual até concluirmos os testes de compatibilidade.

## Proteções já consolidadas

- `admins/{uid}`: leitura própria/admin; escrita bloqueada pelo cliente.
- `userProfiles/{uid}`: leitura própria/admin; update limitado a campos conhecidos; UID imutável.
- `userProfiles/{uid}/fcmTokens/{tokenId}`: somente proprietário/admin.
- `eloInvites/{code}`: leitura apenas enquanto aberto; fechamento controlado.
- `relationships/{id}`: leitura somente por membro/admin.
- `messages`: autoria, tamanho e alterações por ação.
- `notifications`: destinatário só marca `read=true`.
- `eloSocialChats`: acesso restrito aos casais envolvidos.
- `users` e `artifacts`: bloqueados.
- deny-by-default para caminhos não documentados.

## O que ainda não está pronto para bloquear

`relationships/{id}` ainda contém máquinas de estado e economia escritas pelo cliente atual:

- coins / xp
- inventory
- pets
- quests
- streak
- achievements
- dailyQuestion
- quickGame / quickStats
- social embutido

Esses grupos permanecem fora das permissões de update nesta candidate. Antes de publicar, o código que hoje grava esses campos precisa ser convertido em contratos específicos ou em operações confiáveis.

## Critério para publicação

A publicação só deve ocorrer depois de:

1. validar todas as operações legítimas no cliente atual;
2. validar os fluxos de entrada/saída do Elo;
3. validar mensagens, notificações, momentos, cápsulas e social;
4. validar que nenhuma rotina de sincronização tenta alterar campos bloqueados;
5. testar em conta/relacionamento de teste;
6. manter backup do ruleset anterior.
