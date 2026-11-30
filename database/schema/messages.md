# `relationships/{relationshipId}/messages/{messageId}`

## Campos observados

| Campo | Tipo | Função |
|---|---|---|
| `id` | string | ID lógico da mensagem. |
| `senderId` | string | UID do remetente. |
| `type` | string | `text`, `image`, `audio`, `file`, tipos especiais etc. |
| `text` | string | Texto/legenda. |
| `timestamp` | number | Momento da mensagem. |
| `replyTo` | map/null | Referência resumida à mensagem respondida. |
| `reactions` | map | Reação por UID. |
| `readBy` | map | Leitura por UID. |
| `heardBy` | map | Escuta de áudio por UID. |
| `favorites` | map | Favorito por UID. |
| `pinned` | boolean | Fixação no chat. |
| `edited` | boolean | Marcador de edição. |
| `mediaKey` | string | Chave da mídia no R2 quando aplicável. |
| `mediaUrl` | string | URL auxiliar quando aplicável. |
| `mimeType` | string | MIME da mídia. |
| `mediaSize` | number | Tamanho. |
| `duration` | number | Duração de áudio. |
| `fileName` | string | Nome de arquivo. |
| `fileSize` | number | Tamanho do arquivo. |
| `mediaBatchId` | string | Agrupamento de imagens. |
| `mediaBatchIndex` | number | Índice no lote. |
| `mediaBatchCount` | number | Quantidade no lote. |
| `voucher` | map | Estado de voucher quando aplicável. |
| `gift` | map | Estado de presente quando aplicável. |
| `sendState` | string | Estado local/sincronização; avaliar se chega ao banco real. |

## Segurança desejada

- criação somente por membro do relacionamento;
- `senderId` deve ser o UID autenticado;
- conteúdo deve pertencer ao remetente;
- reações/favoritos/leitura/escuta são operações por UID;
- exclusão/edição deve ser limitada ao autor e/ou operação administrativa apropriada;
- `timestamp` e identidade não devem ser falsificados livremente.
