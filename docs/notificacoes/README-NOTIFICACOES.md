# Notificações do Elo

## 1. VAPID
No Firebase Console: Configurações do projeto > Cloud Messaging > Configuração da Web > Certificados de push da Web > Gerar par de chaves.

A **chave pública** já está configurada em `FCM_VAPID_KEY` no `app.js`.

## 2. Ativar permissão
Depois de publicar em HTTPS, entre com Google e abra o sino > "Ativar notificações no aparelho".

## 3. Push em segundo plano
O `sw.js` recebe as mensagens do Firebase Messaging. O envio fica a cargo do **Cloudflare Worker** em `cloudflare-worker/` (endpoint `ELO_PUSH_ENDPOINT` no `app.js`). Veja `cloudflare-worker/README.md` para publicar.

> A antiga Cloud Function (`functions/`) foi removida na V36.12.1: ela duplicaria as notificações enviadas pelo Worker.

## 4. O que já gera notificações
- pedido de aprovação de missão;
- missão aprovada;
- check-in do parceiro;
- nova mensagem de chat;
- nova foto no chat.

As notificações também ficam salvas no Firestore e aparecem dentro do Elo, mesmo antes do push ser configurado.

## V11 - Preferências e VAPID

A chave pública VAPID do projeto foi configurada no `index.html`. O usuário pode abrir a Central de Notificações e tocar em **Configurar notificações** para ativar/desativar categorias: mensagens, missões, Chama, vouchers, momentos, conquistas, pergunta do dia e sistema.

A permissão do navegador só é solicitada quando o usuário toca em **Ativar notificações no aparelho**. Recusar não impede o uso do Elo; apenas desativa o push daquele navegador/dispositivo. As preferências são salvas em `userProfiles/{uid}.notificationPrefs`.
