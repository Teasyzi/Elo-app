# Migration 001 — `eloInvites`

## Motivo

O fluxo antigo precisava ler `relationships/{code}` para descobrir se um código de 4 dígitos existia. Isso impede uma política member-only para o relacionamento.

## Novo modelo

```text
eloInvites/{code}
  relationshipId
  createdBy
  status
  createdAt
```

O documento de convite não deve carregar mensagens, perfil, moedas ou qualquer outro dado privado.

## Compatibilidade

Relacionamentos antigos que ainda não possuem `eloInvites/{code}` recebem o convite quando um membro existente faz login, por `ensureEloInvite()`.

## Rollback

A Rules de produção atual permanece inalterada durante esta fase. O comportamento pode ser revertido retirando as alterações de `app.js` e mantendo o banco intacto.
