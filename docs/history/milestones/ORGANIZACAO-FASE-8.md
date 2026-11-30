# Elo — Organização Fase 8

## Objetivo
Endurecer permissões que podem ser restringidas sem alterar o modelo principal do relacionamento.

## Mudanças de staging
- `eloSocialChats/{chatId}`: criação agora usa `request.resource`; leitura/edição usam o documento existente.
- `eloSocialChats/{chatId}`: `members` deixa de ser livremente alterável após criação; somente `updatedAt`/`lastMessage` podem mudar por usuário comum.
- `eloSocialChats/{chatId}/messages/{messageId}`: somente membros do chat podem ler/criar; `senderCoupleId` deve ser o casal autenticado; texto e timestamp são validados; update/delete por usuário comum ficam negados.
- `relationships/{id}/notifications/{id}`: atualização do usuário comum fica limitada ao destinatário marcando `read=true`.

## Ainda adiado
- `relationships/{id}` por campo.
- `moments` delete/update completo.
- `capsules` delete/update completo.
- economia (coins/xp).
- encerramento seguro do Elo.

Motivo: essas áreas dependem de transições de estado e/ou do fluxo destrutivo `leaveElo` do cliente atual.
