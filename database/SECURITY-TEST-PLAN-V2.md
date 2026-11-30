# Elo — Fase 5: Security Staging V2

## Não publicar ainda

Esta regra foi preparada para teste. `database/firestore.rules` continua sendo a regra permissiva atualmente publicada.

## O que mudou

- O vínculo `userProfiles/{uid}.coupleId` não pode mais apontar livremente para outro relacionamento.
- O ingresso via `eloInvites/{code}` foi transformado em uma operação de lote: relacionamento + perfil + fechamento do convite.
- O convite é fechado ao concluir o ingresso.
- A leitura de `relationships/{id}` depende do UID estar em `relationships/{id}.users`.
- `users` e `artifacts` continuam bloqueados.
- O cliente não altera mais `streak.status` durante o ingresso; o listener recalcula o estado.

## Testes pelo Rules Playground

No Firebase Console → Firestore → Rules → Rules Playground, testar primeiro apenas o perímetro: 

1. **get `relationships/7501` com o UID de um membro atual** → permitir.
2. **get `relationships/7501` com um UID autenticado que não pertença ao Elo 7501** → negar.
3. **get `userProfiles/{UID-de-outro-usuário}` com seu UID** → negar.
4. **get `users/{qualquer-documento}`** → negar.
5. **get `artifacts/{qualquer-documento}`** → negar.
6. **get `eloInvites/7501` como autenticado enquanto o convite estiver `open`** → permitir e expor somente o documento mínimo do convite.
7. **get `eloInvites/7501` como não autenticado** → negar.

## Teste de ingresso

A parte de ingresso usa `getAfter()` para validar uma gravação em lote. O Playground é útil para casos isolados; a validação completa desta operação deve ser feita com o app em uma relação descartável ou no Firebase Local Emulator Suite antes de usar a regra em produção.

## Próxima etapa

Depois de validar os testes de perímetro, vamos fazer um teste controlado de criação/entrada e então publicar as Rules. Só depois disso começaremos as Rules granulares para Coins, XP, pets, streak etc.
