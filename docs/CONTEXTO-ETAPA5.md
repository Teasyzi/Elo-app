# Elo — contexto para continuar a Etapa 5 (em qualquer PC)

Para começar um chat novo (neste PC ou no de casa):

> Leia `docs/CONTEXTO-ETAPA5.md` e vamos continuar a Etapa 5 na branch `feat/etapa5`.

O `CLAUDE.md` na raiz do repositório já aponta para este arquivo e é lido sozinho pelo Claude Code.

---

## 1. Como trabalhar nesta fase
1. **Primeiro conversar e desenhar.** Ideias novas viram lista (o que é, para quem, por que), com escopo enxuto e ordem. Só programar depois do "ok".
2. **Uma feature por vez**, cada uma com commit próprio na `feat/etapa5`, registrada em `docs/CHANGELOG-V37.md` (seção "Features novas").
3. **Cada feature com teste:**
   - Worker e Rules no emulador, quando mexer em dados;
   - interface no Sandbox de ADM;
   - o Recanto também no celular (seção 6).
4. **Consultar antes** de corrigir algo quebrado que apareça no caminho, e registrar a correção no changelog.

## 2. Onde está tudo
- **Repositório:** `github.com/Teasyzi/Elo-app`.
  - Branch de trabalho: **`feat/etapa5`**.
  - Branches anteriores, empilhadas e sem merge: `reorg/v37` → `fix/etapa1-correcoes` → `feat/etapa2-backend` → `feat/etapa3-rules` → `feat/etapa4-vite` → `feat/etapa5`.
- **O `main` (produção) está na V37 desde 08/12** (web publicada pelo GitHub Actions). No ar: **Worker**, **índice do chat**, **APK 0.9.2-rc3 obrigatório** e **Rules da V37** (09/12) — publicação concluída (§8). O TTL das notificações precisa do plano Blaze e ficou de fora.
- **Commits:** mensagens em português, terminando com a linha `Co-Authored-By`. Push na branch da etapa. **Sem merge no `main` sem pedir.** (O `main` foi avançado para a V37 em 08/12, a pedido do usuário; mantenha `main` = `feat/etapa5` enquanto durar a publicação.)

### Features da Etapa 5 (detalhes no changelog)
| Commit | O quê |
|---|---|
| `a50d7c1` | "Pensando em você" + contagem regressiva |
| `8380907` | Duelos no chat (jogo da velha) com aposta de vale |
| `34554f1` → `7af21f9` | **Recanto do Elo**: desenho e Fase 0 (protótipo, personagens, pulo, câmera) |
| `5b5c6f4` → `94f0777` | **Recanto do Elo**: Fase 1 (fazenda completa, testada no Sandbox) |
| `69cbe1d` → `4531d82` | **Recanto do Elo**: Fase 2, bloco A (som e música, retorno das ações, pedidos do dia) |
| `160fb0d` | **Recanto do Elo**: Fase 2, bloco B (câmbio por Elo Coins no Worker, `/recanto`) |
| `d7cef9b` | **Amizades**, primeira leva: cartão do Elo, privacidade, mural com reações, convite por link e QR code |
| `30d4aeb` → `42403ab` | **Design**: consertos visuais e nova Início com a chama viva (o fio vermelho saiu por enquanto) |
| `86bcfff` | **Revisão da Loja**: 64 repetidos saem, 24 itens novos |
| `6a44eb7` → `db53671` | **Telas renovadas**: Perfil, Missões, Bolsa e vitrine da Loja |
| `45cc94b` → `d6d99a3` | **Chat no padrão WhatsApp**: tela cheia, balões, emojis, anexos, segurar mensagem e áudio segurando |
| `78f2baf` | **Momentos**: álbum por mês, tela cheia e "Neste dia" |
| `88de18c` | **Cápsula do Tempo**: envelopes, criação em etapas, abertura animada e texto lacrado nas Rules |
| `67fae33` | **Conquistas**: 28 com níveis, progresso e comemoração; Notificações no Perfil |
| `955c9ef` | **Lista de conversas**: seu amor + Elos amigos, chat com amigos no visual novo |
| `024f56c` | **Recanto bloco C**: guarda-roupa e loja semanal de skins (moedas da fazenda) |
| `8a1bcb7` | **Painel ADM com ferramentas de teste**; estações e loja do Recanto viram na segunda 00:00 de Brasília |
| `8647cba` | **Recanto bloco C2**: casa por dentro, casas compráveis, móveis e guarda-roupa como móvel |
| `94755e4` | **Recanto: mapa maior** (±23) com lago, cercado, pomar, celeiro aberto e postes |
| `cfd8989` | **Recanto bloco C3**: casa no mapa, plantação 3×3 que cresce, adubo, terrenos e construções compradas |
| `ff4e965` | **Recanto bloco C5**: galinhas, vacas e alpacas com ração, carinho e produtos dourados |
| `e4106be` | **Recanto bloco C4**: bancada de ferramentas (enxada, regador, semeadeira, foice) com área 3 em linha / 3×3 |
| `068d5ec` | **Recanto bloco C6**: oficina (batedeira, queijeira, tear) e moinho que faz ração |
| `4431a4d` | **Recanto bloco D1**: portal novo com o fio vermelho, transição e visita só de olhar (Rules: parceiro lê a fazenda) |
| `d01ab35` | **Recanto bloco D2**: ajudar na visita (regar com carinho, carinho nos animais; Worker `recanto.visit`) |
| `ab3ebe1` | **Recanto bloco D3**: caixa de correio, placa de recados, presentes, bilhetes e notificação da visita |

Testes no emulador: **Worker 41/41, Rules 27/27**. O teste do Recanto (`userProfiles/{uid}/recanto/state`) também confere os pedidos do dia (`daily`).

## 3. Backlog
- 🟢 **Amizades (primeira leva feita, parte 19 no changelog).** Ideias da próxima leva, ainda não aprovadas:
  - notificação quando um amigo reage ou publica;
  - desafios e duelos entre Elos;
  - presentear um Elo amigo com vale;
  - visitar a fazenda do Recanto de um Elo amigo.
- 🟡 **Design do app, depois das amizades:**
  - consertos feitos (parte 20 no changelog): selo MODO ADM, avatar, moedas repetidas, ícones da loja, busca cortada, textos de 10px;
  - nova Início com a chama viva feita (partes 21–22) e Loja revisada (parte 23);
  - telas renovadas: Perfil (cartão do personagem), Missões (anel do dia, emoji, "Dia completo!"), Bolsa (Para usar / Combinados) e vitrine da Loja (Novos / Cabem no saldo / Juntos);
  - pendente: um lugar novo para o fio vermelho (akai ito). Chat no padrão WhatsApp feito (falta testar no celular: gravação segurando e teclado). Momentos, Cápsula e Conquistas renovados. Ainda sem renovar: Amigos (já tem a primeira leva). Lista de conversas feita (falta testar com Elos amigos de verdade, depois de publicar Worker e Rules).
- 🟢 **Recanto do Elo**: documento completo em **`docs/RECANTO-DO-ELO.md`**.
  - **§14: Fase 1 feita e testada no Sandbox.**
    - campo 12×8 e 8 culturas por estação;
    - energia, regador e poço;
    - loja de sementes, caixa de venda, barra de itens, comer;
    - cenário com modelos do Quaternius;
    - save no aparelho e na conta;
    - pulo que estica e achata.
  - Fase 0 já tinha: personagens Ultimate Modular com as cores do avatar, botões e partículas por ação, câmera giratória, vitrine do ADM, tela deitada e tela cheia (testado no celular Infinix X6831: 50–60 fps no Alto).
  - **Falta testar a Fase 1 e o bloco A da Fase 2 no celular** (seção 6).
  - **Fase 2, bloco A (feito, §15 do RECANTO-DO-ELO.md):**
    - sons e música gerados no navegador;
    - números que sobem e emojis que voam até o HUD;
    - avisos no chão;
    - pedidos do dia (campo `daily` no save e nas Rules).
  - **Fase 2, bloco B (feito, §16):** câmbio no Worker (`/recanto`, `recanto.exchange`) e balcão no jogo. Só funciona de verdade depois do deploy do Worker V37.
  - **Fase 2, bloco C (feito, §17):** loja semanal de skins com moedas da fazenda (skin inteira ou por partes).
  - **Fase 2, bloco C2 (feito, §18):** casa por dentro (vista de cima, sem teto), 4 casas compráveis, 44 móveis e o guarda-roupa como móvel.
  - **Fase 2, bloco C3 (feito, §20):** casa no mesmo mapa, plantação 3×3 que cresce, adubo, 2 terrenos à venda (casa ou plantação), construções compradas.
  - **Fase 2, bloco C5 (feito, §21):** galinhas, vacas e alpacas; ração, carinho, produtos (dourados com mais ♥).
  - **Fase 2, bloco C4 (feito, §22):** bancada no Celeiro aberto; enxada, regador, semeadeira e foice com área maior.
  - **Fase 2, bloco C6 (feito, §23):** oficina com batedeira, queijeira e tear; moinho faz ração.
  - **Bloco D (portal e visitas) completo:** D1 olhar, D2 ajudar, D3 presentes e recados (§25–27). Funciona de verdade entre duas contas só depois de publicar Worker e Rules. **Próximo:** a escolher. Ideias soltas: mochila, energia máxima, geleia/conserva, cozinhar na casa, pesca no lago.
    - **D3 em duas versões (08/12):** o D3 foi feito ao mesmo tempo no notebook da empresa e no PC de casa. O usuário escolheu o da empresa (`ab3ebe1`), e depois vieram duas correções (emoji cortado no fim do bilhete; painel do correio por cima da faixa da visita). A versão de casa ficou num branch só local (`d3-correio-local`, sem push), que pode ser apagado. Ideias dela que podem voltar se o usuário quiser: notificação montada pelo Worker (`recanto.visit.end`, resumo contado no servidor, como pedia a §24), um presentinho girando em cima da caixa quando tem correio e um anel rosa no chão quando há bilhete não lido.
    - câmbio por Elo Coins pelo Worker (10:1, até 50 por dia);
    - portal e visitas à fazenda do parceiro;
    - guarda-roupa na casa (itens do avatar grátis);
    - skins temáticas compráveis (King, Swat, Spacesuit, SciFi, Soldier), usando a skin inteira ou só partes.
  - Fase 3: animais (pacote Ultimate Animated Animals já baixado), máquinas, cozinhar, casa decorável (pacotes House Interior e Furniture já baixados).
  - Fase 4: pesca, mina, vila, festivais. Fase 5: jogar juntos ao mesmo tempo.
- Liga de Casais e, depois, Batalha de Elos.
- Widget, retrospectiva, mapa e lista de desejos.
- Ideias soltas:
  - mais jogos de turno nos duelos (forca, batalha naval, "quem conhece mais");
  - o parceiro técnico do Sandbox responder duelos.

## Onde paramos (08/12, PC de casa)
- `feat/etapa5` em dia com o GitHub, com o D3 da empresa e as correções. Testes: Worker 41/41, Rules 27/27, conferido no Sandbox de ADM (812×375).
- **PC de casa preparado:** repositório em `C:\Users\luisi\Projetos\Elo-app` (fora do OneDrive), Node 26 (o projeto pede 24, mas check, build e testes passam), Firebase CLI 15.38 global (`firebase`) e JDK 21 (Temurin) no `JAVA_HOME`. `npm ci` feito na raiz e em `database/tests`.
- **Falta neste PC:** Android SDK platform-tools (`adb`) e Android Studio, para testar no celular e gerar APK; a keystore de release do APK; nome e e-mail do git (`git config --global user.name` / `user.email`).
- **Arquivos do adb** (`android/adbkey`, `adbkey.pub`, `analytics.settings`) apareceram na pasta `android/`; agora estão no `.gitignore` (a `adbkey` é uma chave privada e não pode subir).
- **iPhone (09/12/2026, só web):** o teclado do iPhone abre por cima da página. `src/ui/keyboard.js` mede a parte visível (`--elo-kb-top`, `--elo-kb-h`, `--elo-kb`, `body.elo-kb-open`) e as janelas com campo de texto (`#generic-modal`, `#profile-modal`, `#couple-modal` e as janelas da fazenda) passam a ficar acima do teclado, rolando o campo até aparecer. Para testar no navegador: `eloSimulateKeyboard(330)` / `eloSimulateKeyboard(0)`. Contra as "piscadas" no iPhone: o relógio da chama e o foguinho ganharam camada própria e o brilho do foguinho não usa mais `filter: blur`. **Falta confirmar no iPhone de verdade** (teclado e piscadas); o chat continua com o ajuste próprio (`syncChatVisualViewport`).
- **Publicação da V37 começou (08/12):** Worker publicado (§8, passo 1). Sem backup do Firestore: as instruções não pedem, e o usuário preferiu não gastar a cota de leituras do Spark. Índice do chat publicado; TTL fora (precisa do Blaze). Web publicada (`main` = V37). APK 0.9.2-rc1 publicado com chave nova (§8). **Próximo passo da publicação:** testar o APK, a atualização obrigatória e, por último, as Rules (só depois que os dois aparelhos de cada casal estiverem no APK novo).
- **Próximo passo de desenvolvimento:** escolher com o usuário o que vem depois do bloco D (ideias em §3 → Recanto).

## 4. Preparar um PC novo (ex.: o de casa)
1. **Git** + clonar: `git clone https://github.com/Teasyzi/Elo-app.git`, depois `git checkout feat/etapa5`.
2. **Node 24** (nesta máquina ele fica fora do PATH, em `Desktop/node-v24.20.0-win-x64`; em casa, pode instalar normal).
3. `npm ci`, que instala tudo, inclusive `three` e `@gltf-transform/cli`.
4. **Firebase CLI** (`npm i -g firebase-tools`, ou local em `.tools/`, como aqui) e **JDK 21**, para o emulador.
5. **Android SDK platform-tools** (`adb`), para testar no celular. Android Studio, só se for gerar APK.
6. **Contas de teste:** a conta de ADM (Sandbox `__admin_<uid>`) entra pelo Google, e o login só funciona em `localhost`.

### Configuração do navegador embutido (`.claude/launch.json`, fica fora do repositório)
Na pasta que você abrir no Claude Code, crie `.claude/launch.json` ajustando os caminhos:

```json
{
  "version": "0.0.1",
  "configurations": [
    { "name": "elo-dev-adm", "runtimeExecutable": "npx", "runtimeArgs": ["vite", "--port", "5175", "--strictPort"], "port": 5175 },
    { "name": "elo-preview", "runtimeExecutable": "npx", "runtimeArgs": ["vite", "preview", "--port", "4173", "--host", "127.0.0.1"], "port": 4173 }
  ]
}
```
- `elo-dev-adm`: desenvolvimento. Use a **conta de ADM** para cair no Sandbox.
- `elo-preview`: serve o `dist/` (rode `npm run build` antes). O **`--host 127.0.0.1`** é obrigatório para o teste no celular.
- Neste PC também existe `elo-dev` (porta 5174), que abre o **Elo real `8862`, com dados de produção**: não compre, não envie mensagens, não grave nada lá.

### Arquivos que NÃO estão no repositório
- `assets-quaternius/` (zips do Quaternius) e `assets-work/` (os `.gltf` extraídos) ficam fora do repo, em `Elo-NEW/` neste PC.
- **Os modelos prontos do jogo estão no repo** (`public/recanto/models/`). Só precisa dos originais para gerar de novo ou acrescentar roupas.
- Para baixar de novo: quaternius.com → pacote → Download. No Google Drive, faça o download logado, porque sem login dá "cota excedida".
- Para gerar os modelos: extraia `Individual Characters/glTF/*` de cada pacote Ultimate Modular para `../assets-work/men` e `../assets-work/women` e rode `npm run recanto:assets`.

## 5. Comandos
| Comando | Para quê |
|---|---|
| `npm run check` | Sintaxe. Não use `node --check`. |
| `npm run build` | Build. |
| `npm run test:worker` / `npm run test:rules` | Testes no emulador; precisam do emulador no ar. |
| `npm test` | Roda tudo. |
| `npm run recanto:assets` | Regera os modelos 3D. |

- **Emulador:** `firebase emulators:start --only firestore --project demo-elo`, de dentro do repositório, com JDK 21 no PATH. Ao terminar, libere as portas 8080, 4000, 4400, 4500 e 9150.
- Neste PC, o Firebase CLI fica em `Elo-NEW/.tools/node_modules/.bin/firebase.cmd`. Não use `npx firebase`.

## 6. Testar o Recanto no celular (sem publicar)
1. `npm run build`, depois suba o `elo-preview` (porta 4173, com `--host 127.0.0.1`).
2. No celular: Opções do desenvolvedor → **Depuração USB**; ligue o cabo e aceite a permissão.
3. `adb reverse tcp:4173 tcp:4173`.
4. No Chrome do celular: **http://localhost:4173** → conta de ADM → card do Recanto na Home.
5. O cabo precisa ficar ligado. Se a página "não funcionar", confira se o servidor responde em `127.0.0.1` e não só em `::1`.

## 7. Arquitetura (o que importa para criar features)
- **Entrada:** `index.html` → `src/main.js` → `src/app.js` (boot) → `src/runtime.js`.
- **Regras:**
  - módulos de domínio não executam nada no topo além de definir funções e `window.*`;
  - nada de `onclick=` inline: use `data-click="funcao('arg')"`, `data-input`, `data-change`, `data-enter` (parser em `src/ui/actions.js`);
  - CSS de features novas vai no fim de `src/styles/runtime.css`, com as variáveis do tema.
- **Estado:** `S` em `src/core/state.js`; `currentUser`, `coupleId` e `coupleData` são globais de `window`.
- **Dados:**
  - dados simples do casal ficam em `relationships/{id}`, com `xxxChangeIsHonest()` nas Rules;
  - tudo que mexe em Elo Coins, vales, Bolsa ou no Elo de outra pessoa passa pelo **Worker** (`cloudflare-worker/src/*.js`, `runFirestoreTransaction`);
  - lógica dos dois lados fica em `shared/`.
- **Recanto:** `src/recanto/` (index, game, farm-state, world-assets, character, character-gltf, appearance, quality, immersive, showcase) e `shared/recanto.js` (catálogo e regras). Modelos em `public/recanto/models/` (roupas, `crops`, `farm`, `nature`), gerados por `npm run recanto:assets` e `npm run recanto:world` a partir de `../assets-work`. three.js é carregado só ao abrir o jogo. No `npm run dev` existe `window.__recanto` (`debugPlace`, `debugState`, `debugSave`, `debugChar`) para testes automáticos.
- **Dicas de teste no navegador embutido:**
  - deixe a aba em primeiro plano, porque em segundo plano o jogo cai para 1 fps;
  - feche o aviso "Elo para Android" ("Agora não") antes de clicar;
  - como o Worker V37 não está publicado, `/economy`, `/social` e `/elo` respondem "servidor desatualizado" no dev.

## 8. Publicação da V37 (quando decidir)
Ordem (detalhes em `docs/CHANGELOG-V37.md` → "Para publicar"):
1. Worker (`npx wrangler deploy`). ✅ **Publicado em 08/12/2026** pelo PC de casa, a partir de `f8603e8` (`feat/etapa5`): versão `fbab2d13-d690-4d80-9fdc-b262d1ae8eaa`. Conferido: `/push`, `/media`, `/economy`, `/social`, `/elo` e `/recanto` respondem (401 sem login, nenhuma 404). Versão anterior (V36): `96353b19-a51a-4566-9ff9-cfe5cd3c8be2`; para voltar: `cd cloudflare-worker; npx wrangler rollback 96353b19-a51a-4566-9ff9-cfe5cd3c8be2`.
   - Se mudar algo no Worker antes de publicar o app, publique de novo (`npx wrangler deploy`) e anote a versão aqui.
   - ✅ **Republicado em 09/12/2026:** versão `e740968b-73ae-42e8-8f22-6120ef5d5af9` (a partir de `3d29ff6`): não manda push de mensagem para quem está com o chat do casal aberto (`presence/{uid}.chatOpenAt` < 50 s). Para voltar à anterior: `npx wrangler rollback fbab2d13-d690-4d80-9fdc-b262d1ae8eaa`.
2. Índices e TTL (`firebase deploy --only firestore:indexes`).
   - ✅ **Índice publicado em 08/12/2026** (`messages`: `type` ↑, `timestamp` ↓, conferido com `firebase firestore:indexes`). ⚠️ **O TTL não entrou:** o Firestore só aceita TTL com cobrança ativada (plano Blaze) e o projeto está no Spark (erro 403 "billing disabled"). Sem TTL nada quebra: o app e o Worker continuam gravando `expiresAt`, só não há limpeza automática (como na V36). Se um dia ativar o Blaze, rode o mesmo comando de novo. Enquanto estiver no Spark, `firebase deploy --only firestore:indexes` vai falhar no TTL depois de criar os índices; para as Rules use `--only firestore:rules`, que não é afetado.
3. App (web + APK, atualização obrigatória do APK; antes do merge no `main`, trocar *Settings → Pages → Source* para GitHub Actions).
   - ✅ **Web publicada em 08/12/2026:** a fonte do GitHub Pages passou para **GitHub Actions** (pela API, `build_type=workflow`) e o `main` avançou de `45d0a90` (V36.12-rc6) para `1ff5135` (fast-forward da `feat/etapa5`). O workflow "Deploy GitHub Pages" (run 48210634930) fez build e deploy; https://teasyzi.github.io/Elo-app/ serve `37.0-rc1` (cache do SW `elo-v37-0-rc1-…`) e abre sem erros no console. Para voltar a web para a V36: `git push --force origin 45d0a90:main` **e** trocar o Pages de volta para "Deploy from a branch" (`main`, `/`), porque a V36 não tem build. ⚠️ A partir daqui, quem usa o site já está na V37 (a Bolsa migra para subcoleção na primeira ação); o APK antigo não enxerga os vales migrados até o APK novo sair.
   - ✅ **APK publicado em 08/12/2026, gerado no PC de casa:** Release `v0.9.2-rc1` (pré-release), `app-android-release-0.9.2-rc1.apk`, `versionCode 41`, SHA-256 `55EF1307…94DF`, 12.612.337 bytes; `android-version.json` aponta para ele (`minimumVersionCode` ainda 1). 🔑 **Chave nova:** a antiga (`349CA5A6…`, que assinou os RC1–RC4) não foi encontrada neste PC. Criamos `android/elo-release.jks` (PKCS12, alias `elo`, válida até 2054, certificado `13D2FB5E37FCE7D69604771E97281ED5A92B7C33E51012152E9D3BCC6ED06FC2`), fora do git, com backup na pasta do Google Drive "Elo - chave de assinatura (NÃO APAGAR)" (com LEIA-ME); a senha fica com o usuário, separada. Por isso **quem tem o APK antigo precisa desinstalar e instalar de novo uma vez** (o aviso do app antigo diz isso; os dados voltam com o login do Google). Se a chave antiga aparecer no notebook, não use mais: os próximos APKs saem todos com a nova. Para gerar neste PC: `npm run android:sync`, depois em `android/` `gradlew.bat assembleRelease` com `JAVA_HOME` no JDK 21 e `ANDROID_HOME` em `%LOCALAPPDATA%\Android\Sdk`.
   - ✅ **Recanto em BETA para todos (09/12/2026)** e **APK 0.9.2-rc2** (Release `v0.9.2-rc2`, `versionCode 42`, SHA-256 `8A12B75D…0678`), que já vem com a BETA; o `android-version.json` aponta para ele. Na BETA: cartão "Recanto do Elo · BETA" na Home para todos; ferramentas de teste (×60, +1.000 moedas, avançar tempo, recomeçar fazenda…) e o **câmbio por Elo Coins só no Sandbox de ADM** (`recantoTestTools` em `src/recanto/game.js`; o bloqueio do câmbio é só no app, o Worker ainda aceita `recanto.exchange`). Para sair da BETA: liberar o câmbio e tirar a etiqueta.
   - ⏳ **Atualização obrigatória:** depois de testar o APK novo, `minimumVersionCode: 42` no `android-version.json`; esperar os dois aparelhos de cada casal (`userProfiles/{uid}.androidAppVersionCode`) antes das Rules.
   - ✅ **Atualização obrigatória ligada em 09/12/2026:** `minimumVersionCode: 43` (APK 0.9.2-rc3, Release `v0.9.2-rc3`), commit `f7e62c7`.
4. Rules (staging → produção).
   - ✅ **Rules da V37 publicadas em 09/12/2026** (`firebase deploy --only firestore:rules`, a partir de `f7e62c7`), depois que o usuário confirmou que todos já estavam na versão nova. Já aceitam `presence/{uid}.chatOpenAt` (notificações). Conferido no Sandbox de ADM: Home e chat abrem, `chatOpenAt` grava, sem erro de permissão. **Publicação da V37 concluída.** Para voltar: republicar uma regra anterior pelo console do Firebase (histórico de Rules) ou `database/rules-history/`.

## 9. Versões
- `ELO_WEB_VERSION = '37.0-rc1'`; `ELO_WHATSNEW_VERSION = '37.0'`.
- APK `versionCode 43`, `versionName 0.9.2-rc3` (chave nova `elo-release.jks`); mínimo obrigatório 43.

## 10. Preferências do usuário
- Conversa em português (Brasil).
- Liberdade para rodar npm e as ferramentas locais.
- Commit e push na branch da etapa, sem merge no `main` sem pedir.
- Corrigir o que estiver claramente quebrado, mas consultar antes e registrar cada diferença no changelog.
- Nada de compras, mensagens ou gravações no Elo real `8862`.
- Gosta de detalhes visuais caprichados (cores, ícones, partículas, animações): "esses mínimos detalhes fazem a diferença".
