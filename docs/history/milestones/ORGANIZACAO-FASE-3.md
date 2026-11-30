# Organização — Fase 3

## Objetivo

Preparar a segurança do Firestore sem quebrar o Elo atual.

## Descoberta principal

O aplicativo ainda depende de ler `relationships/{code}` durante `joinElo()`. Por isso, uma regra member-only imediata quebraria a entrada por código.

A próxima alteração de código deve introduzir `eloInvites/{code}` para que o código de convite não dê acesso ao documento privado do relacionamento.

## Ordem

1. Adicionar `eloInvites`.
2. Alterar criação/entrada do Elo.
3. Testar criação, convite e entrada.
4. Testar login existente.
5. Publicar as Rules endurecidas.
6. Testar chat, momentos, notificações, cápsulas e social.
7. Só depois limpar coleções legadas.
