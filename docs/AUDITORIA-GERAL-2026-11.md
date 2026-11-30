# Elo — Auditoria geral + plano (2026-11-30)

Base auditada: `Elo-organizado-fase32-security-staging` (runtime `36.12-rc6`), comparada com `github.com/Teasyzi/Elo-app` (`main`, último commit 2026-09-04).

> O GitHub **não tem** a versão organizada. `main` ainda tem o layout antigo (V36-*.txt, hotfixes 15/21/23–26, `functions/`, `www/`, `script2-4.js`). As 30+ pastas/zips de fase só existem no seu PC, sem git.

Gravidade: 🔴 crítico · 🟠 alto · 🟡 médio · ⚪ melhoria

---

## 1. Segurança e Firebase

| # | Grav. | Achado | Onde |
|---|---|---|---|
| S1 | 🔴 | As Rules em produção são `allow read, write: if request.auth != null`. Qualquer conta Google logada lê/escreve **qualquer** Elo: chats, fotos, humor, respostas, moedas. | `database/firestore.rules` |
| S2 | 🔴 | Os IDs dos Elos são números de **4 dígitos** (`relationships/0000…9999`): dá para listar todos, e o limite é de 10 mil casais (colisões crescem bem antes). O ID do documento é o próprio código do convite. | `app.js:1957`, `app.js:2004` |
| S3 | 🔴 | A economia roda inteira no cliente: saldo, preço e recompensas são gravados pelo navegador. `buyStoreItem(id, price, title)` aceita o **preço como argumento** (`app.js:2572`). Com a S1 aberta, dá para dar 1 milhão de coins para si mesmo pelo console. | `app.js:2572-2590`, `5288`, `2105` |
| S4 | 🟠 | O social busca **outro casal inteiro** com `where('social.code','==',…)` e recebe o documento completo dele (respostas, humor, inventário). Isso também **impede** fechar as Rules: com Rules corretas essa query falha. | `app.js` `findEloBySocialCode` |
| S5 | 🟠 | O candidato `security-staging-v5` existe, mas nunca foi publicado porque o runtime depende de escrever em campos livres do documento principal. As Rules só vão fechar depois de reorganizar os dados (ver §6). | `database/rules-history/` |
| S6 | 🟡 | Worker: o token de ação da notificação ("Responder") vale por 7 dias e pode ser reutilizado (replay). O CORS cai em `*` se `ALLOWED_ORIGIN` não estiver configurado. | `cloudflare-worker/src/index.js` |
| S7 | 🟡 | CDN sem versão fixa: `unpkg.com/@phosphor-icons/web` (sem versão). Se publicarem uma versão que quebre, todos os ícones somem. | `index.html:19` |

## 2. Vínculo / login

| # | Grav. | Achado | Onde |
|---|---|---|---|
| L1 | 🔴 provável | Se o snapshot do Elo chega **sem documento** (o Firestore faz isso quando o app abre offline ou com rede ruim, com `fromCache: true`), o app apaga `elo_coupleId` e grava `userProfiles.coupleId = null`. A gravação fica na fila e sobe quando a rede volta, e **o usuário perde o vínculo**. Não há checagem de `snap.metadata.fromCache`. Isso combina com a série de commits RC6 "restauração do vínculo". | `app.js:7716-7735` |

## 3. Chat

| # | Grav. | Achado | Onde |
|---|---|---|---|
| C1 | 🟠 | `typing`/`lastSeen` ficam **no documento principal do casal**. Cada "digitando…" faz o parceiro baixar o documento inteiro de novo (fotos base64, inventário, missões…) e roda `stableSerialize` nele. Também gera conflito com as transações de compra e de missões. | `app.js:3040-3078` |
| C2 | 🟠 | Busca no chat e "Perfil do parceiro" baixam **todo o histórico** (150 por página, até 100 páginas = 15 mil leituras de uma vez). É caro e lento. | `app.js:6964`, `7000`, `7104` |
| C3 | 🟡 | "Não lidas" vem de `localStorage('elo_chat_last_seen')`: muda por aparelho e zera ao reinstalar. Também só conta dentro da janela recente. | `app.js:139`, `2947` |
| C4 | 🟡 | A ordem das mensagens usa `Date.now()` do aparelho. Com relógio desajustado, as mensagens ficam fora de ordem entre os dois celulares. | mensagens em geral |
| C5 | ⚪ | Apagar uma mensagem com mídia não apaga o arquivo no R2 (confirmar). | — |

## 4. Notificações

| # | Grav. | Achado | Onde |
|---|---|---|---|
| N1 | 🔴 | **As preferências não batem com os tipos.** As preferências usam `quests`, `streak`, `vouchers`, `moments`, `daily`, `achievements`. As notificações saem com `quest`, `quest_approved`, `quest_rejected`, `quest_cancelled`, `checkin`, `gift`. O Worker compara `prefs[category]`, então desligar "Missões", "Sequência" ou "Presentes" **não faz nada**. | `app.js:55`, Worker `/push` |
| N2 | 🔴 | **Tokens velhos nunca são apagados.** O Worker lista 50 tokens sem ordem, usa os 20 primeiros e ignora o erro `UNREGISTERED`. Depois de várias reinstalações (rc1→rc6, web + APK), o token atual pode ficar fora dos 20 e **o push não chega**. | Worker `fsList(...).slice(0,20)` |
| N3 | 🟠 | Quem dispara o push é o **cliente que enviou**, logo depois de gravar. Se o app fechar ou cair a rede nesse instante, a notificação fica como `pending` para sempre. Não há nova tentativa. | `app.js:4464` |
| N4 | 🟠 | Não existe notificação para pergunta do dia, momentos, jogo rápido, cápsula, humor nem conquistas, apesar de existirem preferências para vários deles. | `createPartnerNotification` (15 chamadas) |
| N5 | 🟡 | Web/PWA: o toque abre só `./index.html`, sem levar ao chat ou ao item. Sem `tag`, cada push vira uma notificação separada. | `sw.js` |
| N6 | 🟡 | O Worker pede um token OAuth novo ao Google em **cada** push e manda o FCM em sequência. Isso acrescenta uns 300–800 ms. Dá para guardar o token em cache por ~50 min e enviar em paralelo. | Worker |
| N7 | ⚪ | A coleção `notifications` só cresce, porque não há limpeza (TTL). | — |

## 5. Loja, compras e economia

| # | Grav. | Achado | Onde |
|---|---|---|---|
| E1 | 🔴 | **Temas comprados ficam no `localStorage`.** Ao reinstalar, limpar dados ou trocar de aparelho, o usuário perde o que pagou. O `v36-11.js` tenta sincronizar com `userProfiles.appearance` em paralelo, mas há **5 implementações** de `ownedKey()` espalhadas nos hotfixes. As partículas personalizadas não sincronizam. | `app.js:2221`, `v36-11.js:55-63`, hotfixes 16/17/20, core |
| E2 | 🟠 | O inventário é um **array dentro do documento do casal**. Cada compra reescreve o array inteiro, ele cresce sem limite (o documento tem teto de 1 MB) e disputa as transações com typing e missões. | `app.js:2585` |
| E3 | 🟠 | `buyStoreItem` não checa `isStoreItemLive` (o `buyStoreItemAsGift` checa) e usa o preço que vem do clique, não o do catálogo. | `app.js:2572` |
| E4 | 🟡 | `missionRewardFromDom` descobre a recompensa **lendo o texto da tela** (regex `+N Coins`). | `v36-11.js:79` |

## 6. Minigames e conteúdo

| # | Grav. | Achado | Onde |
|---|---|---|---|
| G1 | 🟠 | **O jogo rápido tem duas implementações.** O `v36-11.js` substitui `window.newCoupleGame` (bancos maiores, ordem sequencial) e deixa a lógica de hash do `app.js` como código morto. Uma correção num lugar não chega ao outro. | `v36-11.js:72-75`, `app.js:6716` |
| G2 | 🟠 | **Pergunta do dia, humor e cápsula usam data UTC** (`toISOString().slice(0,10)`). No Brasil o "dia" vira às **21h**: quem responde às 22h cai no dia seguinte e a pergunta muda. As missões já usam `getGameDateKey()` local. | `app.js:6570`, `6635-6636`, `7172` |
| G3 | 🟡 | Só existem **8 perguntas do dia**, que se repetem a cada 8 dias. | `app.js:6634` |
| G4 | 🟡 | Os jogos não dão recompensa nem notificam o parceiro ("Fulano te desafiou"). | — |

## 7. Código, desempenho e build

| # | Grav. | Achado |
|---|---|---|
| P1 | 🟠 | `app.js` tem **562 KB** num arquivo só, sem minificação, mais 11 hotfixes que se sobrepõem (`MutationObserver`/`setInterval` em vários). Corrigir um bug vira arqueologia. |
| P2 | 🟠 | Fotos dos Momentos ficam como **base64 dentro do Firestore** (não no R2). O listener baixa todas as imagens. |
| P3 | 🟡 | Firebase SDK 10.8.0 por CDN, sem bundler. Tailwind 68 KB mais `styles.css` de 165 KB. |
| P4 | 🟡 | Campos legados ainda são criados em Elos novos: `messages: []`, `quests: []`, `inventory: []`, `stats.streak/lives`. |
| P5 | ⚪ | Não há testes automatizados (os planos de teste são só docs). Não há monitoramento de erros. |

---

## 8. Firebase — organização alvo

```
userProfiles/{uid}                       perfil, prefs, coupleId
userProfiles/{uid}/fcmTokens/{token}     + lastSeenAt (para limpar)
userProfiles/{uid}/entitlements/{id}     temas/partículas comprados (escrito pelo Worker)

relationships/{autoId}                   só dados estáveis: users (nome, foto URL), datas, streak, stats
  /presence/{uid}                        typing, lastSeen (escrita frequente, isolada)
  /wallet/{uid}                          coins, xp (só o Worker escreve)
  /inventory/{invId}                     1 doc por item
  /messages /moments /capsules /notifications  (já existem; moments → URL do R2)
  /games/{gameId}                        jogo rápido, duelos, histórico
  /farm/state  /farm/plots/{plotId}      jardim do casal
  /daily/{YYYY-MM-DD}                    pergunta do dia + humor do dia

eloInvites/{código 6 chars}              relationshipId, expiresAt, status
socialProfiles/{socialCode}              público e mínimo: nome do casal, avatar, relationshipId
leagues/{seasonId}/members/{relId}       placar da liga entre casais
```

Regra de ouro: **o que vale dinheiro ou pontos (coins, compras, recompensas, placar) só o Worker escreve.** O cliente pede (`POST /store/buy`) e o Worker valida preço, saldo e item em transação. Como vocês estão no Spark sem Functions, o Worker já é o backend.

---

## 9. Ideias novas

### Jogos de longo prazo (cuidar)
1. **Jardim do Elo (fazendinha).** Cada um planta sementes compradas com coins. As plantas crescem em tempo real (4h, 12h, 2 dias) e precisam ser regadas pelos **dois**: se só um cuida, cresce mais devagar. A colheita dá coins e itens de decoração. Também dá para ter eventos sazonais (Natal, Dia dos Namorados) com sementes raras, e regar a planta do parceiro manda uma notificação ("💧 Fulano regou seu girassol"). O crescimento é calculado de `plantedAt` com `serverTimestamp`, então não tem trapaça e nem precisa de servidor rodando.
2. **Nosso Cantinho (casa).** Uma casa ou quarto que o casal decora com móveis da loja. Itens raros saem do jardim e das ligas. Os amigos podem visitar.
3. *(O Pet V1 foi aposentado. Vale anotar o motivo antes de começar o jardim, para não repetir.)*

### Competitivo entre o casal
4. **Duelos com aposta de voucher.** Mini-arcades rápidos e assíncronos: reflexo, memória, palavra embaralhada, quiz "quem me conhece mais". Quem perde paga um voucher da Bolsa (ex.: "massagem de 10 min"). Isso reaproveita o sistema de vouchers que já existe.
5. **Jogos de turno no chat.** Jogo da velha, Lig-4, forca, Stop/Adedonha. Cada jogada é uma mensagem especial.
6. **Desenho e adivinhação.** Um desenha e o outro adivinha (canvas → R2).
7. **Placar semanal do casal.** Quem fez mais missões, check-ins e duelos ganhou. O prêmio é simbólico (coroa no avatar por uma semana).

### Competitivo entre casais (usa o social que já existe)
8. **Batalha de Elos (guerra assíncrona).** Cada casal tem um "Reino" com muralhas e torres. As ações diárias do casal (check-in, missões, jardim) geram **energia**, que vira ataque ou defesa contra Elos amigos. Tudo é resolvido no Worker por turno (sem tempo real), em temporadas de 2–4 semanas com ranking e prêmios cosméticos.
9. **Liga de Casais.** Uma liga semanal entre amigos, com pontos por consistência (sequência, missões em dupla). É mais simples que a guerra e boa para lançar primeiro.
10. **Quiz casal × casal.** Cada casal responde sobre si mesmo e ganha quem acertar mais sobre o próprio par.

### Relacionamento (rápido de fazer, alto impacto)
11. **Botão "Pensando em você"**: um toque manda vibração e push. É o recurso mais barato e o mais usado nesse tipo de app.
12. **Contagem regressiva** para o próximo encontro ou viagem (ótimo para quem namora à distância).
13. **Lista de desejos do casal** (bucket list) com check e foto de prova, que pode virar missão.
14. **Mapa de lugares** visitados juntos.
15. **Widget Android** com dias juntos, foto do dia e sequência.
16. **Retrospectiva** mensal ou anual no estilo "Wrapped" (mensagens, fotos, jogos, sequência).
17. **Banco de perguntas do dia** com 365+ perguntas, categorias e pergunta "picante" opcional (opt-in).

---

## 10. Plano de execução (passo a passo)

Cada etapa sai como uma versão RC testada no staging antes de produção.

**Etapa 0 — Base (1–2 dias).** Sem isso as outras etapas não andam.
- Colocar a versão organizada no git e subir para o GitHub numa branch (`reorg/v37`), arquivando o layout antigo.
- Criar um projeto Firebase de **staging** e um Worker de staging.
- Configurar o Emulator Suite para rodar testes das Rules.

**Etapa 1 — Correções rápidas sem mudar o modelo de dados (3–5 dias).**
- L1: ignorar snapshot `fromCache` sem documento e nunca zerar o `coupleId` sem confirmar no servidor.
- N1: normalizar a categoria (`quest_*` → `quests`, `checkin` → `streak`, `gift` → `vouchers`) no cliente **e** no Worker.
- N2: o Worker apaga token `UNREGISTERED`/`INVALID_ARGUMENT`; o cliente grava `lastSeenAt`; usar os tokens mais recentes.
- N6: cache do token OAuth e envio em paralelo.
- G2: uma função única `localDateKey()` para pergunta, humor, cápsula e check-in.
- E1: temas e partículas passam a valer pela nuvem (`userProfiles.appearance`) e o `localStorage` vira só cache. Remover as 5 cópias.
- E3: preço sempre do catálogo; checar `isStoreItemLive`.
- G1: uma só implementação do jogo rápido; G3: banco de perguntas maior.
- S7: fixar versões das CDNs.

**Etapa 2 — Reorganizar dados + backend no Worker (1–2 semanas).**
- `presence/{uid}` fora do documento principal (C1).
- Economia no Worker: `/store/buy`, `/store/gift`, `/quest/reward`, `/checkin`; `wallet/{uid}` e `inventory/{id}` (S3, E2).
- `socialProfiles/{code}` público e mínimo (S4).
- Novos Elos com ID aleatório e convite de 6 caracteres com validade; Elos antigos de 4 dígitos continuam funcionando (S2).
- Momentos no R2 com migração gradual (P2).
- Leitura do chat em `members/{uid}.lastReadAt` (C3); busca limitada ou índice leve (C2).

**Etapa 3 — Fechar as Rules (3–5 dias).**
- Adaptar o `security-staging-v5` ao modelo novo, testar no emulador, publicar no staging, uma semana de uso real e depois produção (S1, S5).

**Etapa 4 — Modularizar o código (1–2 semanas, pode andar junto com a 5).**
- Vite + módulos por domínio (`chat/`, `store/`, `games/`, `notifications/`…), absorver os hotfixes no código-fonte, minificar e gerar o `www/` pelo build (P1, P3).

**Etapa 5 — Novas features (por ordem de retorno).**
1. "Pensando em você" + contagem regressiva + notificações que faltam (N4)
2. Duelos com aposta de voucher + jogos de turno no chat
3. Jardim do Elo (MVP: 6 plantas, regar, colher, 1 evento)
4. Liga de Casais → depois a Batalha de Elos
5. Widget, Retrospectiva, Mapa, Bucket list
