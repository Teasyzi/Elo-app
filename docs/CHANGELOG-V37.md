# Elo V37 — Changelog

## 37.0-rc1 · Etapa 1 (correções rápidas)

Referências entre parênteses = itens de `docs/AUDITORIA-GERAL-2026-11.md`.

### Vínculo
- (L1) Um snapshot vindo do cache sem documento não desfaz mais o vínculo. O app só limpa o `coupleId` depois que `getDocFromServer` confirma que o Elo não existe, e só zera o perfil se ele ainda aponta para aquele Elo.

### Notificações
- (N1) Tipos normalizados para as chaves de preferência (`quest_*`→`quests`, `checkin`→`streak`, `gift`→`vouchers`, …), no app e no Worker. Notificações antigas também são respeitadas.
- Corrigido: `loadNotificationPrefs()` nunca era chamado, então a tela abria tudo ligado e sobrescrevia as escolhas ao salvar. Agora carrega no login.
- (N2) Worker: pagina todos os tokens, usa os 10 mais recentes (`updatedAt`) e **apaga** tokens que o FCM declara mortos (404/UNREGISTERED).
- (N6) Worker: cache do token OAuth (~55 min) e envio FCM em paralelo.
- (N4, parcial) Novas notificações para a pergunta do dia e para novas rodadas do jogo rápido (no máximo 1 a cada 10 min). Nova preferência **🎲 Jogos**.
- A resposta pela notificação respeita a preferência "Mensagens" do destinatário.

### Loja e compras
- (E1) Temas, tema personalizado e partículas são gravados em `userProfiles/{uid}.appearance` **na mesma transação** que desconta as moedas. No login, o app une nuvem e aparelho e sobe compras antigas que só existiam no aparelho.
- (E1) `v36-11.js`: a sincronização de temas passou a unir em vez de substituir. Só o reset do ADM substitui a lista.
- (E3) `buyStoreItem` usa preço e título do catálogo e recusa item fora da Loja.

### Jogos e conteúdo
- (G1) Uma só implementação do jogo rápido (o override do `v36-11.js` foi removido). Cada modo percorre uma ordem embaralhada por casal sem repetir (`quickGameModeSeq.{modo}`).
- (G3) Novo `elo-content-v37.js`: 125 perguntas do dia (eram 8) e 40/36/36 rodadas nos três modos.
- (G2) Pergunta do dia, humor, cápsula e datas usam o dia **local** (antes, UTC: o dia virava às 21h no Brasil). A pergunta já salva no dia é mantida.

### Infra
- (S7) Phosphor Icons fixado em `@2.1.2` (a versão que já estava em uso).
- Versão `37.0-rc1` (cache do SW `elo-v37-0-rc1`). O modal de novidades continua preso às notas do 36.12 até haver notas novas.
- `elo-content-v37.js` incluído no SW e no `prepare-capacitor.mjs`.

### Para publicar
1. **Worker:** `cd cloudflare-worker; npx wrangler deploy`. É compatível com o app antigo e pode ir primeiro.
2. **Web/PWA:** fazer merge em `main` depois de testar.
3. **APK:** `npm run android:sync` e gerar a build.

### Impacto nas Rules (Etapa 3)
O candidato de Rules precisa permitir:
- `userProfiles/{uid}.appearance.{ownedThemes, customParticles, customThemeUnlocked, customTheme, syncedAt}`;
- `relationships/{id}.quickGameSequence` e `quickGameModeSeq`.
