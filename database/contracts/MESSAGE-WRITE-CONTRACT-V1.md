# Elo — Message Write Contract V1

Status: AUDITORIA — não publicar isoladamente.

## Tipos de mensagem observados no cliente

- `text`
- `audio`
- `image`
- `file`
- `gift`
- `voucher`
- `special`

## Campos comuns observados

- `id`
- `senderId`
- `recipientUid` (em alguns fluxos)
- `type`
- `text`
- `timestamp`
- `replyTo`
- `reactions`
- `readBy`
- `pinned`
- `favorites`
- `heardBy`
- `edited`

## Campos de mídia

- `mediaKey`
- `mediaUrl`
- `mimeType`
- `mediaSize`
- `duration`
- `fileName`
- `mediaBatchId`
- `mediaBatchIndex`
- `mediaBatchCount`

## Campos de estado/especial

- `gift`
- `voucher`
- `sendState` aparece no estado de interface/otimista e não deve ser tratado automaticamente como campo de confiança do banco.

## Diretriz de Rules

1. criação exige membro do relacionamento e `senderId == request.auth.uid`;
2. `type` deve pertencer ao conjunto permitido;
3. campos obrigatórios variam conforme o tipo;
4. mapas por usuário (`reactions`, `favorites`, `heardBy`, `readBy`) só podem ser alterados pelo próprio UID;
5. edição de texto pertence ao autor e deve alterar apenas `text` + `edited`;
6. exclusão pertence ao autor ou a um fluxo administrativo definido;
7. voucher/gift exigem contrato de estado separado, pois representam efeitos econômicos/compromissos.
