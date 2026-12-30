# Elo V37 — Changelog

## 37.0-rc1 · Etapa 4 (Vite e código sem hotfixes)

### Build (parte 1)
- Vite gera `dist/` (GitHub Pages, via `.github/workflows/pages.yml`) e `www/` (APK). Firebase SDK 10.8.0 e ícones Phosphor 2.1.2 vêm do npm. Detalhes em `docs/ETAPA4-VITE.md`.

### Hotfixes absorvidos (parte 2)
- Os 11 hotfixes `app-fluidity-*` e o `v36-11.js` saíram do runtime. O comportamento foi para `src/app.js`, `src/runtime.js`, `src/admin/`, `src/themes/`, `src/ui/`, `src/chat/` e `src/core/`. Os arquivos antigos ficam em `archive/retired-features/fluidity-hotfixes-v36/`.
- Uma só definição de posse de temas (eram 5 cópias de `ownedKey()`/`ownedThemes()`), um só catálogo (base + 6 temas grátis) e um só seletor (Studio V2).
- Sem monkey-patch em `window.*`, sem `setInterval`/`MutationObserver` reinstalando funções.

### Divisão por domínio (parte 3)
- O `src/app.js` virou 54 módulos em `src/<domínio>/` e um boot que roda a inicialização na ordem original. Os `let` compartilhados foram para `S` (`src/core/state.js`). Sem mudança de comportamento: mesmo CSS, mesmas funções em `window.*` e o mesmo resultado nos testes de navegador.

### Diferenças de comportamento (correções aprovadas na parte 2)
Os patches brigavam entre si. O que eles pretendiam agora funciona:
- **Criar / editar meu tema** abre o criador. Antes, o hotfix "theme-exit" fechava o criador na hora e reabria o Studio.
- **Prévia de tema premium** não mistura mais com o tema grátis atual (antes ficavam as duas classes, ex.: Cinema + Sakura).
- **Sair da prévia** restaura o tema anterior com as cores certas. Antes, um tema grátis ficava como "Akai + Cinema" sem paleta até recarregar (o listener do "theme-exit" nunca rodava).
- O Studio V2 ganhou a linha **Meu tema** (existia só no Studio antigo, que não abria mais).
- O Studio **fecha** depois de escolher um tema (antes fechava para os temas grátis e reabria para Akai/premium).
- Tocar no texto de um tema premium bloqueado não compra mais: só os botões **Testar** e **Comprar** agem.
- Trocar de um tema com partículas (ex.: Sakura) para um tema grátis remove as partículas.

### Correções aprovadas na Etapa 5
- **Criador de avatar** não depende mais da API de opções da DiceBear para abrir: os controles usados pelo Elo ficam no app, a prévia local aparece imediatamente e a imagem remota só substitui quando carrega. O painel do criador ganhou uma prévia maior e listas de opções mais confortáveis.
- **Quintal** ajusta a posição da flor/móvel para o espaço livre mais próximo quando o ponto tocado cai numa borda, numa colisão ou fora do terreno; também avisa quando o toque não atingiu o chão. No Ultra, o canvas usa um limite menor de pixels para aliviar os buffers de pós-processamento.
- **Moradores da Akai Ville** têm destinos separados por bairro, velocidades individuais maiores, desaceleram e viram com suavidade e fazem gestos ocasionais quando descansam. Os modelos passam a carregar em grupos de dois para reduzir picos no primeiro acesso à vila.
- **Rosto dos personagens 3D** aproveita as sobrancelhas escolhidas no avatar e ganhou uma sombra sutil de nariz para dar mais volume à expressão.
- **Recanto fica azul ao redimensionar a janela**: o ajuste da tela agora espera a janela parar de ser arrastada, ignora medidas transitórias quase nulas e limita a resolução do canvas conforme o tamanho e os limites da GPU. Isso também reduz realocações repetidas dos alvos do Ultra.
- **Missão concluída pelo ADM no Sandbox** credita as Coins. Antes, só o XP entrava: `adminCompleteMission` lia a recompensa do texto do card procurando "+N Coins", mas o card mostra o ícone de moeda e "+N". Agora a recompensa vem do catálogo de missões (`getQuestByInstanceId`), a mesma fonte da aprovação normal. O bug já existia no `main` (V36.11).
- **Atalho "Avatar" do perfil** para logo abaixo da barra de atalhos. Antes, a conta usava `offsetTop`, medido a partir do overlay do modal e não da área que rola: a rolagem passava ~110px e o título "Crie seu personagem" ficava escondido atrás da barra. Também existia no `main`.
- **Compra de tema e criador de tema** mostram "O servidor do Elo está desatualizado…" quando o Worker não tem a rota (antes, o genérico "Não foi possível desbloquear o tema."), como a Loja e os vouchers já faziam.
- **Aviso "Notificações bloqueadas"** ganhou um ×: dispensar esconde por 7 dias neste aparelho. Antes ele cobria o topo de todas as telas (nome, Coins, Chama) sem como fechar.
- **Notas de novidades da V37** (`ELO_WHATSNEW_VERSION` = `37.0`): o modal aparece uma vez para todos com as mudanças da V37. As notas antigas falavam do Celestial, que está suspenso.
- **Painel ADM · "Responder jogo atual"** avisa quando não há rodada esperando o parceiro. Antes abria o jogo sem fazer nada.
- `window.ELO_V36_11.version` / `ELO_FLUIDITY.version` vêm de `ELO_WEB_VERSION` (estavam fixas em "37.0-etapa4").

### Pendências opcionais da Etapa 4 (feitas na Etapa 5)
- **Fonte Inter local** (`@fontsource/inter` 5.1.1, só o alfabeto latino, pesos 400/500/700/900): o app não chama mais o Google Fonts e a fonte funciona offline. São 224 KB no bundle/APK; o navegador baixa só o peso usado.
- **`ui/render.js` dividido por aba**: o HTML de cada aba está em `src/ui/tabs/{home,store,quests,friends,inventory}.js`; o `updateUI` ficou com cabeçalho, navegação e montagem (461 → 98 linhas). Mesmo HTML, sem mudança de comportamento.

- **`onclick=` inline → ações declarativas** (`src/ui/actions.js`): 246 handlers viraram `data-click`/`data-input`/`data-change`/`data-enter`, tratados por um único listener. O valor não é executado como código: um parser aceita só chamadas a funções globais com argumentos literais, então um texto que quebre as aspas é recusado. Auditoria no Sandbox: 1.186 ações em todas as abas e modais, todas válidas.
- **Fio do Akai Ito volta a reagir ao toque** (`pulseEloThread`): a função saiu junto com o código dos Pets (fase 25) e o toque não fazia nada.

### Backlog de dados (parte 3)
- **(N7) TTL nas notificações:** cada notificação nova grava `expiresAt` (Timestamp, +30 dias), no app e no Worker. A política de TTL está em `database/firestore.indexes.json` (`fieldOverrides`, `ttl: true`) e passa a valer com `firebase deploy --only firestore:indexes`. Notificações antigas (sem `expiresAt`) não são apagadas pelo TTL.
- **(C2) Histórico do chat sem baixar tudo** (`src/chat/history.js`):
  - Abrir uma foto do chat baixava a conversa inteira (até 15 mil leituras). Agora o visualizador busca só as fotos (`where type == 'image'`) ou só o lote da foto.
  - Perfil do parceiro: contagens por agregação `count()`; cada aba busca só o seu tipo (fotos, áudios, arquivos) e favoritos por `favorites.<uid> == true`. Só a aba **Links** ainda lê o texto da conversa inteira, e só se for aberta.
  - Busca no chat: os resultados aparecem a cada página carregada, e o carregamento para quando a busca é fechada (retoma de onde parou na próxima vez).
  - "Ir para a mensagem" funciona com mensagens que ainda não estão na memória (busca a mensagem e as vizinhas).
  - Precisa do índice composto `messages (type ↑, timestamp ↓)` em `database/firestore.indexes.json`. Sem ele, cada consulta cai no arquivo completo, como antes (nada quebra).
- **(E2) Bolsa como subcoleção** `relationships/{id}/inventory/{invId}`:
  - O Worker grava cada vale como documento (`store.buy`, `store.giftVoucher`, `inventory.use`, `voucher.review`). Elos antigos migram na primeira ação que toca a Bolsa ou em `inventory.migrate` (o app chama ao abrir se ainda houver o array): o array vira documentos e o campo `inventory` é apagado na mesma transação (`inventoryVersion: 2`).
  - O app escuta só os vales ativos (`available`/`pending`) e monta `coupleData.inventory` unindo o array antigo (se ainda existir) e a subcoleção.
  - Rules: o casal lê `inventory/`; só ADM/Worker grava. Apagar o Elo também apaga a subcoleção.
  - Testes: Worker 24 (novo: migração do array) e Rules 18 (novo: Bolsa só de leitura).
  - ⚠️ Compatibilidade: um APK/PWA antigo (V36) não lê a subcoleção. Como o Worker V37 já exige a atualização do app, isso entra junto.
- **(P2) Momentos no R2:**
  - Foto nova sobe pelo `/media/upload` (o mesmo do chat, já em produção) e o documento guarda só `mediaKey` (+ `url: ''`, para passar nas Rules atuais e nas novas). Se o R2 falhar, o momento é salvo do jeito antigo (base64) para não se perder.
  - A galeria carrega as fotos do R2 pelo Worker (`GET /media`, só membros do Elo), com cache em memória.
  - Migração gradual: ao abrir a galeria, se houver fotos em base64, o app chama `moments.migrate` (Worker, rota `/elo`), que manda 5 por vez para o R2 e troca o documento para `mediaKey`.
  - Rules V37: `mediaKey` só é aceito se for da pasta deste Elo e de quem envia.
- **(S2) ID aleatório e convite de 6 caracteres:**
  - Elos novos: ID de 20 caracteres aleatórios (não dá para listar nem adivinhar) e convite `eloInvites/{código}` de 6 letras/números, sem I, O, 0 e 1, válido por 7 dias. O Elo guarda `inviteCode`/`inviteExpiresAt`.
  - Elos antigos de 4 dígitos continuam funcionando igual (o ID é o próprio código, que não expira).
  - Nova ação `elo.renewInvite`: o dono de um Elo ainda sem par gera outro código (o anterior é apagado). O modal do casal mostra a validade e o botão **Gerar novo código**.
  - App: o campo de código aceita os dois formatos (maiúsculas, sem traço, link colado); a troca de Elo usa o ID que o servidor devolve; textos de "4 dígitos" viraram "código do convite".
  - Testes: Worker 26 (novos: convite novo/expirado/renovado e Elo antigo de 4 dígitos).

### Features novas
- **Pensando em você** (`src/home/thinking.js`): card na Home com o botão **Enviar 💭**. Avisa o parceiro por push ("Fulano está pensando em você") e, com o app aberto, por um aviso na hora. O card mostra quem pensou por último ("pensou em você há 5 min" → **Pensar de volta**) e quantas vezes o casal já pensou um no outro. Intervalo mínimo de 1 min no app; as Rules exigem a hora do servidor (±1 min), 30 s entre envios e o total subindo de 1 em 1. A notificação entra na preferência "Mensagens".
- **Contagem regressiva** (`src/home/countdown.js`): card na Home para uma data do casal (reencontro, viagem, aniversário), com nome, ícone e data. Mostra quantos dias faltam, "Chegou o dia! 🎉" na data e quanto tempo passou depois. Qualquer um dos dois define, troca ou remove. Rules: título de 1 a 40 caracteres, data AAAA-MM-DD, `setBy` = quem salvou.
- Funcionam com as Rules atuais de produção (testado no Sandbox) e com as Rules V37 (testes 21/21).
- **Duelos no chat** (`src/games/duel.js`, `shared/elo-duels.js`): no menu de anexos do chat, **Desafio** abre o jogo da velha por turnos, com aposta opcional de um vale de favor (massagem, escolher o filme, lavar a louça…, sem custo em Elo Coins).
  - O estado fica na mensagem (`type: duel`), então o tabuleiro atualiza ao vivo para os dois. Quem desafia começa; quem é desafiado aceita ou recusa; quem desafiou pode cancelar antes da resposta.
  - O Worker (`/economy`: `duel.create`, `duel.respond`, `duel.cancel`, `duel.move`) valida turno, casa livre e vencedor. Na vitória com aposta, cria na mesma transação o vale (Bolsa + mensagem de vale) devido por quem perdeu, e o resto segue o fluxo normal de vales. Empate: ninguém deve nada.
  - Rules: o app não cria nem altera mensagens de duelo.
  - Push para o parceiro no desafio, no aceite e no fim do jogo (preferência "Jogos").
  - Testes: Worker 28 (novos: partida completa com vale, jogadas inválidas, empate, recusa e cancelamento) e Rules 22.
  - ⚠️ Depende do deploy do Worker V37. Até lá, o app mostra "servidor desatualizado".
- **Recanto do Elo**: jogo de fazenda em 3D que substitui o "Jardim do Elo". Decisões, arquitetura e fases em `docs/RECANTO-DO-ELO.md`.
  - **Fase 0 (protótipo técnico)**, só no Sandbox de ADM (card na Home → "Juntos"):
    - personagem provisório pintado a partir do avatar;
    - joystick;
    - canteiro: arar, plantar, regar, crescer, colher e vender;
    - dia de 20 min e estação semanal;
    - níveis de qualidade Baixo, Médio e Alto, com Automático;
    - jogado deitado e em tela cheia: em pé, pausa e mostra "Gire o celular"; botão de tela cheia no computador;
    - personagens Ultimate Modular (Quaternius, CC0) com as cores do avatar e animações de parado, andar, correr e interagir. Modelos em `public/recanto/models/` (~3,4 MB no total, ~550 KB por jogador), gerados por `npm run recanto:assets`;
    - vitrine do ADM com todas as roupas e skins temáticas (King, Swat, Spacesuit, SciFi, Soldier), que ficam para comprar na Fase 2;
    - depois do teste no celular (Infinix X6831, 50–60 fps no Alto):
      - seleção do canteiro mais estável (o mais perto à frente, sem ficar pulando), com quadrado na cor da ação;
      - botão colorido por ação: arar marrom com pá, plantar verde com planta, regar azul com gota, colher laranja com cesta, vender dourado com moedas;
      - partículas: terra, folhas, gotas, brilho e moedas;
      - o personagem vira para o canteiro antes de agir.
    - **pulo** (botão ao lado da ação; Espaço no computador, E/Enter faz a ação), com poeira e sombra encolhendo;
    - **câmera**: arrastar na tela gira em volta do personagem, pinça ou roda do mouse aproxima/afasta, dois toques voltam ao padrão; o joystick anda para onde a câmera olha.
  - **Fase 1 (fazenda)**, detalhes em RECANTO-DO-ELO.md §14:
    - campo 12×8, 8 culturas por estação, energia, regador e poço, loja de sementes, caixa de venda, barra de itens, comer;
    - cenário com modelos do Quaternius;
    - save no aparelho e em `userProfiles/{uid}/recanto/state`;
    - pulo que estica e achata.
    - **Rules:** novo `userProfiles/{uid}/recanto/{docId}` (só o dono, só "state", formato e limites); teste novo nas Rules (23/23).
  - **Fase 2, bloco A (polimento)**, detalhes em RECANTO-DO-ELO.md §15:
    - **Som e música** (`src/recanto/audio.js`): tudo gerado no navegador (Web Audio), sem arquivos para baixar.
      - Há um efeito por ação: arar, plantar, regar, encher o regador, colher, vender, moedas chegando, comprar, comer, pular, pousar, passos, escolher item, abrir e fechar menus, ação bloqueada e portal.
      - Música ambiente generativa (caixinha de música com acordes suaves): mais lenta e grave à noite, com passarinhos de dia e grilos à noite.
      - Botão de som no HUD. Na engrenagem, volumes de música e de efeitos, salvos no aparelho.
      - O áudio liga no primeiro toque e pausa com o app em segundo plano ou o celular em pé.
    - **Retorno das ações** (`src/recanto/hud-fx.js`):
      - números que sobem do lugar da ação (−3 ⚡ ao arar, 💧 ao regar, +1 🥕 ao colher, +N 🪙 ao vender, +N ⚡ ao comer);
      - emojis que voam até o HUD (a colheita vai para a barra de itens, as moedas para o contador, a energia para a barra), com um pulinho no destino;
      - contador de moedas que "rola" até o valor novo;
      - câmera treme de leve ao arar;
      - ação bloqueada (sem energia, sem água…) treme o rótulo e toca um som de erro;
      - avisos no chão: anel e setinha na caixa de venda quando há colheita, e no poço quando o regador está vazio.
    - **Pedidos do dia** (`recantoDailyOrders` em `shared/recanto.js`):
      - 3 pedidos por dia, os mesmos para todo mundo (o casal recebe os mesmos), virando à meia-noite de Brasília;
      - o primeiro é sempre colher uma cultura rápida da estação; os outros dois são arar, regar, vender ou comer;
      - pagam moeda da fazenda: hoje de 40 a 140 por pedido;
      - botão 📋 no HUD, com selo de quantos estão prontos, brilho dourado e som quando um fica pronto;
      - na janela de pedidos: barra de progresso e botão de entregar;
      - save: campo novo `daily` (`d` dia, `p` progresso, `c` entregue);
      - teste no Sandbox: "Outros pedidos".
      - **Rules:** `recantoStateIsHonest()` aceita `daily` com formato fechado (só `d`, `p`, `c`; listas de até 3). O teste do Recanto ganhou 3 casos (Rules 23/23; Worker 28/28 sem mudanças).
    - Menus e avisos ficam por cima dos números que sobem.
  - **Fase 2, bloco B: câmbio por Elo Coins**, detalhes em RECANTO-DO-ELO.md §16:
    - **Worker:**
      - rota nova `/recanto`, ação `recanto.exchange` (`cloudflare-worker/src/recanto.js`);
      - troca 10 moedas da fazenda por 1 Elo Coin, até 50 Elo Coins por dia, virando à meia-noite de Brasília;
      - só troca moeda **ganha** no jogo (vendas e pedidos, `stats.earned`) que ainda não foi trocada, então as 150 iniciais e os testes não contam;
      - numa única transação: soma as Elo Coins no Elo, desconta da fazenda salva e atualiza o controle em `userProfiles/{uid}/recanto/exchange`;
      - recusa quem não é do Elo, fazenda não salva na conta e valores inválidos (só números inteiros de 1 a 50).
    - **No jogo:**
      - balcão de câmbio com toldo rosa e uma moeda girando, perto da estrada;
      - a janela mostra a taxa, as moedas trocáveis, quanto já foi trocado hoje (x/50), o seletor (− +, 1, 10, Máx.) e o botão de trocar;
      - antes de trocar, o app grava a fazenda na conta;
      - sem Elo, avisa que o câmbio é só dentro de um Elo.
    - **Rules:** sem mudança de regra (o dono só grava o "state"); o teste do Recanto agora confere que o dono lê, mas não grava, o `exchange`.
    - **Testes:** Worker 33/33 (+5 do câmbio, `cloudflare-worker/test/recanto.emulator.test.mjs`, já no `npm run test:worker`) e Rules 23/23.
    - Testado no Sandbox:
      - a janela e o seletor;
      - com o Worker de produção, aparece "servidor desatualizado" sem mexer nas moedas;
      - com a resposta do Worker simulada, as moedas, o "Hoje" e o aviso atualizam.
    - ⚠️ Depende do deploy do Worker V37.
  - `CLAUDE.md` e `docs/CONTEXTO-ETAPA5.md` no repositório, para continuar em outro PC.
    - Progresso salvo só no aparelho.
  - Dependências novas: `three` 0.187 (pedaço separado do build, carregado só ao abrir o jogo) e `@gltf-transform/cli` 4.5.1 (dev).
  - `src/runtime.js` redesenha a aba atual depois da verificação de ADM. Antes, cards só de ADM apareciam só depois de trocar de aba.
  - Sem mudanças no Worker nem nas Rules.
- **Amizades entre Elos, primeira leva** (antes só havia o código e o chat):
  - **Cartão do Elo:**
    - tocar num Elo amigo abre o perfil: os dois avatares, nomes, nível e título de cada um, a chama (atual e recorde), há quanto tempo estão juntos, as conquistas e quantos amigos têm;
    - botões Conversar e Remover;
    - o cartão fica em `socialCards/{coupleId}`, montado e gravado **só pelo Worker** (`social.refreshCard`), sem moedas, conversas ou respostas;
    - o app pede a atualização quando algo do cartão muda (no máximo 1 vez por minuto) ou a cada 6 h.
  - **Privacidade:**
    - o casal escolhe o que os amigos veem: nível, chama, conquistas e datas;
    - tudo ligado por padrão; qualquer um dos dois muda (`social.setShare`, campo `social.share` do Elo);
    - vale para o cartão e para o mural.
  - **Mural da amizade:**
    - o app avisa o Worker (`social.post`) quando acontece algo no Elo:
      - alguém sobe de nível;
      - a chama bate uma marca (7, 14, 30, 50, 100… dias);
      - desbloqueiam uma conquista;
      - fazem mesversário ou aniversário de namoro;
    - o Worker **confere no próprio Elo** antes de publicar: nível já atingido, chama viva na marca, conquista dos últimos 14 dias, data nos últimos 3 dias. Os ids dos posts são fixos, então nada sai duas vezes. São até 6 por chamada;
    - o mural mostra os posts do próprio Elo e dos amigos (os 6 últimos de cada, até 24);
    - reações ❤️ 🔥 👏 😂 🥹, uma por Elo, tocar de novo tira (`social.react`, só o próprio Elo ou Elos amigos). Mostra quem reagiu.
  - **Adicionar amigos:**
    - o código aparece como **#CÓDIGO**;
    - tela nova com **QR code** e botões **Enviar convite** (compartilhar do celular) e **Copiar link**. O QR é gerado no aparelho pela `qrcode-generator` 1.5.2 (MIT, aprovada), carregada só ao abrir a tela (22 KB);
    - o link é `https://teasyzi.github.io/Elo-app/?amigo=CÓDIGO`:
      - quem já usa o Elo e abre o link (ou aponta a câmera para o QR) vê "{Elo} quer ser amigo de vocês" com Adicionar / Agora não;
      - quem não tem conta cai no site. A tela de entrada avisa do convite; o código fica guardado no aparelho e a pergunta aparece quando o Elo tiver as duas pessoas;
      - link de código inexistente, do próprio Elo ou de quem já é amigo é ignorado.
  - **Aba Amigos reorganizada:**
    - cartão do casal no topo, com o código e o atalho de privacidade;
    - pedidos recebidos;
    - amigos em fileira com os avatares e a chama;
    - mural embaixo.
  - **Código compartilhado:** `shared/elo-social.js` reúne níveis (`XP_LEVELS`), conquistas (`ACHIEVEMENTS`), chama viva, datas de Brasília e as regras do mural. `src/core/progress.js` e `src/home/achievements.js` usam de lá, sem mudança de comportamento.
  - **Rules:**
    - `socialCards/{id}` e `posts/` são lidos pelo próprio Elo e pelos Elos amigos (o Elo de quem lê vem de `userProfiles/{uid}.coupleId`);
    - ninguém grava pelo app, e listar todos os cartões é proibido.
  - **Testes:**
    - Worker 37/37 (+4: cartão e privacidade, chama vencida/intruso/Elo incompleto, mural, reações);
    - Rules 24/24 (+1: cartão e mural só para o Elo e amigos);
    - testado no Sandbox com o Worker simulado: aba, perfil, mural, reações, privacidade, QR e o link `?amigo=`.
  - ⚠️ Depende do deploy do Worker V37 e das Rules novas. Até lá, a aba funciona, mas o cartão e o mural ficam vazios.
- **Design, consertos (antes da renovação das telas):**
  - **Cabeçalho:**
    - o avatar mostra o personagem do Elo. Antes, aparecia a foto da conta Google e, quando ela não carregava, só a inicial ("L"); a foto continua como segunda opção;
    - o botão **ADM** saiu do canto superior direito, onde cobria a Chama, e virou uma aba fina na lateral direita;
    - no Sandbox, a própria aba fica vermelha e diz **MODO ADM**. Antes, um selo fixo ficava por cima do nome.
  - **Início:** o quadro "Suas coins" repetia o saldo do cabeçalho. No lugar entrou **"Juntos há N dias"**; sem data definida, mostra "Definir" e abre a escolha da data.
  - **Loja e Bolsa:**
    - cada item ganhou um emoji pelo nome (`src/store/item-emoji.js`: 💆 massagem, 🍕 pizza, 🎬 cinema… são 112 diferentes nos 236 itens). Antes, todos os itens da categoria tinham o mesmo ícone (todo Presente era um coração);
    - cada categoria tem sua cor no ícone e na etiqueta;
    - a busca ("Buscar na loja") não fica mais cortada pelo seletor de ordem;
    - as descrições e o preço ficaram maiores.
  - **Textos pequenos:** os textos de 8, 9 e 10px (160 lugares) passam a 10, 10,5 e 11px.
  - Testado no Sandbox em tela de celular (375 px): Início, Missões, Loja, Bolsa e Amigos, sem estouro de largura.
- **Nova Início, com a chama viva** (a tela caiu de ~1.840px para ~1.410px de altura no celular):
  - **Chama no coração:**
    - o coração do fio vermelho ganhou uma chama animada dentro: ela tremula, brilha e solta faíscas. Embaixo aparecem os dias seguidos (`src/streak/flame.js`);
    - **a cor muda nas marcas:** laranja (1+), dourada (7+), rosa (30+), azul (50+), violeta (100+), esmeralda (200+) e eterna (365+, muda de cor sem parar). O foguinho do cabeçalho acompanha a cor;
    - **comemoração:** ao chegar numa cor nova, a tela escurece, a chama troca de cor com um estouro de luz e aparece o nome da cor nova. Cada pessoa vê **uma vez**, quando abrir o app, então os dois veem;
    - quando a chama cresce um dia, ela dá um pulo e o número cresce;
    - chama apagada (0 dias) fica cinza e parada;
    - tocar na chama abre os detalhes: recorde, tempo até a virada, quanto falta para a próxima cor e o próximo prêmio, e as cores já conquistadas;
    - **o que é guardado:** "o que esta pessoa já viu" fica no aparelho (`elo_flame_seen_<elo>_<uid>`). Sem mudança no Worker nem nas Rules.
  - **Ajuste depois de ver no celular:**
    - a chama ficou sozinha e maior, sem o coração atrás;
    - o fio vermelho (akai ito) **saiu da Início por enquanto**. Ele não lembrava o fio do destino; volta depois, num lugar que combine. Testamos uma versão com laços e a legenda 赤い糸, mas não ficou boa.
  - O card grande da Chama saiu. Abaixo do casal ficou uma faixa com Você ✓ / tempo até a virada / parceiro ✓, o botão "Manter a chama hoje" (na cor da chama) e "Faltam N dias para a próxima cor".
  - **"Hoje" em quadradinhos coloridos:** Missões (x/4), Pergunta do dia (Responder / Esperando / Ver respostas), Jogo rápido e Como estou. Cada um ganha ✓ verde quando está feito. O card do Chat saiu, porque a barra de baixo já tem o Chat com o aviso de novas mensagens.
  - **Novidade dos amigos:** o post mais recente de um Elo amigo no mural. Tocar leva para a aba Amigos.
  - **Atalhos:** Momentos, Cápsula, Resumo e Conquistas numa fileira.
  - **Nossa história** virou uma faixa: os dias juntos e quanto falta para o próximo marco (100 dias, 1 ano, 500 dias…).
  - Textos da Início maiores e quadradinhos entrando com animação leve. Quem prefere menos movimento no celular vê tudo parado.
  - Testado no Sandbox (375 px) com a chama simulada em 52 dias: a comemoração rosa → azul, o pulo do dia novo, a folha de detalhes e o resto da tela. Para rever a comemoração, no console: `eloTestFlame(50)`.
- **Revisão da Loja** (proposta aprovada em `docs/LOJA-REVISAO.md`):
  - **64 itens repetidos saíram da vitrine**, por exemplo:
    - Beijo Extra × Vale-Beijo;
    - dois "Você controla a TV";
    - três "Férias" a 100.000;
    - vários "Vale-…" que repetiam outro item mais barato;
    - os "Vales" épicos sem descrição;
    - Coringa Supremo e Passe Livre Sup., que dependiam de coringas inexistentes.
  - **Ajustes de nome e preço:**
    - ex.: Vale-Beijo 100, Passe Livre/Duplo/Triplo 100/180/250, Controle da TV, Mimo à Escolha, Dia de Realeza;
    - nomes abreviados escritos por inteiro.
  - **24 itens novos** (ids 308–331), por exemplo:
    - Cafuné, Banho Relaxante, Mercado por Minha Conta, Hoje Eu Cozinho;
    - Veto, Noite de Jogos, Cozinhar Juntos, Ver as Estrelas, Aula a Dois;
    - Carta para o Futuro, Pote de Recados, Show dos Sonhos.
  - Vitrine: **196 itens** (antes 236), sem título repetido.
  - **Como saem:** `STORE_RETIRED_IDS` em `shared/elo-economy-v37.js` marca `retired: true`. O item continua no catálogo, mas `isStoreItemLive()` devolve falso. O Worker recusa comprar ou presentear (`unavailable`), e **quem já tem o vale na Bolsa continua usando**.
  - **Teste:** Worker 38/38 (+1: nenhum título repetido, item retirado recusado sem cobrar, vale retirado na Bolsa ainda usável, item novo à venda). Rules 24/24.
  - ⚠️ App e Worker V37 têm que ir juntos, porque o catálogo é compartilhado.

- **Perfil renovado:**
  - o card de nível virou um **card do personagem**: o boneco grande, o nome, o nível e a barra de XP;
  - sem foto, a caixa da foto mostra o personagem (antes, uma letra);
  - o botão **Salvar** só acende quando algo mudou ("Nada para salvar" / "Salvar alterações"). Fechar sem mudança não grava nada.
- **Missões renovadas** (`src/ui/tabs/quests.js`, `src/quests/quest-visuals.js`):
  - o bloco laranja virou um **anel do dia** (x/4), com o tempo até as novas missões e quanto ainda dá para ganhar hoje (+Coins e +XP das que faltam). Com as 4 feitas, o anel fica verde: "Tudo feito hoje!";
  - cada missão tem um **emoji** (pelo assunto: 💌 bilhete, 🧺 piquenique, 🍝 refeição, 📸 foto…) e a **cor da dificuldade** na borda (fácil verde, média laranja, difícil vermelha);
  - botão **"Fiz"** maior, na cor da missão. Esperando aprovação: "Esperando · desfazer". Recusada: "De novo", com o aviso. Concluída: ✓ verde, missão riscada e apagada;
  - **ao ser aprovada**, "+Coins +XP" sobe na tela, uma vez por missão;
  - **ao fechar todas**, a tela "Dia completo! 🏆" com confete e o total do dia, uma vez por dia. Para rever no Sandbox: `eloTestQuestParty()`;
  - "Para você aprovar" (missões do parceiro) com o emoji e botões Recusar / Aprovar 💚 maiores;
  - **o que é guardado:** "o que esta pessoa já viu hoje" fica no aparelho (`elo_quests_seen_<elo>_<uid>`). O primeiro acesso do dia não comemora o que já estava feito. Sem mudança no Worker nem nas Rules;
  - testado no Sandbox (375 px) com estados simulados só na tela: concluída, esperando, recusada e as 4 concluídas.
- **Bolsa renovada** (`src/ui/tabs/inventory.js`):
  - no topo, o saldo e três números: vales **para usar**, **combinados** e **já usados**;
  - **Para usar:** cada vale com o emoji do item, a descrição da Loja e um botão "Usar" maior. A descrição vem do catálogo pelo `itemId` (vale de duelo não tem);
  - **Combinados** (antes "Pendências"): "Você faz para <nome>" (laranja) e "<nome> faz para você" (roxo). Tocar abre o Chat, como antes;
  - **Bolsa vazia:** sugere até 4 itens da Loja que cabem no saldo, um por categoria e os mais caros primeiro. Sem saldo, os 3 mais baratos. Tocar abre o item; há também "Ver a Loja toda";
  - testado no Sandbox (375 px) vazia e com vales simulados só na tela.
- **Vitrine da Loja** (`src/ui/tabs/store.js`):
  - **faixa de destaques** no topo da lista (em "Tudo", e some durante a busca), com três abas e cards que rolam para o lado:
    - **✨ Novos:** os 24 itens que entraram na revisão (`STORE_NEW_IDS`, exportado de `shared/elo-economy-v37.js`);
    - **🪙 Cabem no saldo:** os 12 mais caros que você já pode comprar;
    - **💑 Juntos:** rolês e itens para fazer a dois, do mais barato ao mais caro;
  - tocar num card abre os detalhes do item, como na lista;
  - **botão da Bolsa** com o nome, o número de vales para usar e um ponto laranja quando há combinados (antes, só um ícone com o número de pendências);
  - Worker 38/38 e Rules 24/24 (o catálogo compartilhado só ganhou o export). Testado no Sandbox (375 px).

- **Chat no padrão WhatsApp** (4 commits: `src/chat/chat-header.js`, `emoji-panel.js`, `hold-record.js` e ajustes em `render.js`, `interactions.js`, `composer.js`, `attachments.js`):
  - **tela cheia no celular:** dentro do Chat somem o cabeçalho do app e a barra de baixo. No computador fica como antes, com a barra lateral;
  - **topo:** ← voltar (para a aba de onde veio; o voltar do Android também sai do Chat), o personagem do parceiro, o nome e o status: "online", "digitando…" ou "visto por último hoje às 14:32". Um só menu ⋮: Perfil, Pesquisar, Mídia/arquivos/favoritas, Aparência da conversa e Selecionar mensagens;
  - **balões:** rabinho na primeira mensagem de cada sequência, hora e ✓✓ dentro do balão (✓✓ azul quando lida), reação como pílula pequena encostada no balão;
  - **fundo com desenhos** (corações, chamas, estrelas, notas) bem discretos sobre a cor do tema. Na Aparência há o novo "Desenhos" (padrão) e "Tema" sem desenhos. Os papéis de parede Corações, Noite, Liso e imagem própria voltaram a aparecer (antes ficavam escondidos atrás do fundo do tema);
  - **datas:** "Hoje", "Ontem", o dia da semana na última semana e depois "1 de dezembro". A data fica presa no topo enquanto rola;
  - **"N mensagens não lidas":** faixa antes da primeira mensagem não lida ao abrir o Chat;
  - **botão ↓ redondo** no canto quando a conversa está longe do fim, com o número de novas;
  - **campo:** 😊 | Mensagem | 📎 📷 e o botão redondo 🎤/➤. A câmera some enquanto há texto;
  - **painel de emojis** no lugar do teclado: Recentes, Carinhas, Amor, Gestos, Comida, Atividades, Natureza e Símbolos. O ícone vira ⌨️ para voltar ao teclado. Recentes ficam no aparelho (`elo_emoji_recent`);
  - **📎 anexos** em ícones redondos coloridos: Documento, Câmera, Galeria, Presente (abre a Loja em Presentes), Vale (abre a Bolsa) e Desafio;
  - **segurar uma mensagem:** ela fica marcada, aparece a fileira de reações e o topo vira a barra de ações: Responder, Favoritar, Copiar, Encaminhar, Excluir (só as suas) e ⋮ (Fixar, Info, Editar, Selecionar…). O **+** da fileira abre qualquer emoji como reação;
  - **áudio segurando o microfone:** segurar grava, soltar envia, arrastar para a esquerda cancela e para cima trava (continua gravando com Lixeira/Enviar). Um toque rápido funciona como antes;
  - cards de presente e de vale mais compactos (de ~270 px para ~170 px de altura);
  - sem mudança no Worker nem nas Rules (reação com qualquer emoji já era permitida pelas Rules). Testado no Sandbox (375 px e 1280 px) com conversa simulada só na tela. O gesto de segurar/arrastar foi testado com toques simulados; **falta testar no celular de verdade** (gravação real e teclado).
- **Momentos renovados** (`src/moments/moments.js`):
  - **álbum** em 3 colunas, separado por mês, com "N momentos juntos" no topo e o botão **+** flutuante;
  - **várias fotos de uma vez** (até 10), com prévia e uma legenda para todas;
  - **visualizador em tela cheia:** foto grande, quem postou, data, legenda, "2 de 7", reações (tocar de novo tira a reação), baixar e deslizar para a anterior/próxima;
  - **"Neste dia":** fotos de 1 mês ou 1+ ano atrás no mesmo dia aparecem no topo do álbum e num card na Home (a mais antiga primeiro);
  - sem mudança no Worker nem nas Rules. Testado no Sandbox (375 px) com fotos simuladas só na tela.
- **Cápsula do Tempo renovada** (`src/home/capsules.js`, saiu de `src/home/extras.js`):
  - **envelopes** com lacre de cera: fechadas mostram "abre em 23 dias" / "abre em 3 meses" / "abre em 1 ano" e quem escreveu; tocar numa fechada faz o envelope tremer. Separadas em Fechadas e Abertas;
  - **criação em 3 etapas:** carta (título + texto) → quando abre (atalhos 1 mês, 6 meses, 1 ano e Próximo aniversário de namoro, ou outra data) → prévia do envelope e "Selar";
  - **abertura animada** na primeira leitura (lacre quebra, aba abre, carta sobe) e card **"Uma cápsula abriu hoje 💌"** na Home até a pessoa ler (vale por 14 dias; quem já leu fica no aparelho, `elo_caps_opened_*`);
  - **privacidade (Rules):** o texto das cápsulas novas fica em `capsules/{id}/sealed/content`, que só pode ser lido a partir de `openAt` (ou por quem escreveu). O envelope exige data futura, título até 60 e não pode trazer o texto junto (`sealed: true`). Cápsulas antigas (texto no envelope) continuam funcionando, mas o texto delas segue legível antes da data. Novo teste nas Rules (**25/25**);
  - **precisa publicar as Rules** antes do app novo: com as Rules antigas, selar uma cápsula nova falha (a subcoleção `sealed` não existe nelas).
- **Conquistas renovadas** (`src/home/achievements.js`, lista em `shared/elo-social.js`):
  - **28 conquistas** (eram 7; os ids antigos continuam) em 7 categorias: Chama e Sinergia, Missões, Conversa, Momentos e Cápsulas, Loja e Elo Coins, Elos amigos e Recanto. Cada uma é **bronze, prata ou ouro** e tem um emoji;
  - **fechadas mostram o progresso** ("5/10 missões", barra) e **abertas, a data** ("8 de dez de 2026"). No topo, total desbloqueado e quantas de cada nível;
  - contagens (mensagens, áudios, presentes, momentos, cápsulas, itens comprados) usam `count()` do Firestore, guardadas por 30 min e relidas ao abrir a tela. Colheitas vêm do Recanto da própria pessoa;
  - **comemoração em tela cheia** (medalha na cor do nível, raios girando) uma vez para cada pessoa (`elo_ach_seen_*` no aparelho). Várias de uma vez viram uma só: a de maior nível + "N outras". Na primeira vez depois da atualização, as que já existiam não comemoram. Para rever no Sandbox: `eloTestAchievement('streak_100')`;
  - **sem Elo Coins** por conquista, por enquanto; o aviso "🏆 Conquista desbloqueada!" saiu (a comemoração substitui);
  - **"Notificações do aparelho"** saiu das Conquistas e foi para o Perfil, acima de "Sair da conta";
  - o cartão e o mural dos Elos amigos mostram o emoji de cada conquista. O Worker usa a lista nova ao publicar (teste do cartão ajustado para a ordem da lista). Sem mudança nas Rules (só adicionar conquistas, como antes).
- **Lista de conversas** (`src/chat/chat-list.js`; a aba Chat agora abre a lista):
  - **"Conversas"** no padrão WhatsApp, com a barra de baixo visível: **seu amor fixo no topo** (personagem, ● online, 💗, a chama, a última mensagem com ✓✓ se foi sua, "digitando…" e o número de não lidas) e, abaixo, os **Elos amigos** pela última mensagem ("Júlia: bora jantar?", "Vocês: …", hora/Ontem/dia da semana, número de não lidas);
  - **Pesquisar** por nome e filtros **Tudo / Não lidas**. Sem amigos, um convite leva à aba Amigos;
  - o número no ícone do Chat soma o casal e os amigos;
  - **← volta para a lista**; da lista, o ← (e o voltar do Android) volta para a aba de antes. Notificação de mensagem, "Ir para o chat" da Bolsa, desafio e "ir para a mensagem" da busca abrem **direto** o chat do casal;
  - **conversa com Elo amigo** saiu da aba Amigos e abre dentro do Chat, **no mesmo visual** do chat do casal (topo com o casal, fundo com desenhos, balões agrupados com o nome de quem mandou, datas, campo redondo). Só texto e emojis por enquanto; áudio e foto ficam para depois;
  - **dados:** `eloSocialChats/{a__b}` ganha `lastAt`, `lastSenderCoupleId`, `lastSenderName` e `readBy.{uid}` ("lido até" de cada pessoa). Um listener por amigo; não lidas contadas com `count()` só quando há novidade. Sem índice novo;
  - **Rules:** a conversa ainda vazia pode ser escutada pelos dois Elos (pelo id `elo1__elo2`); cada pessoa só mexe no próprio `readBy`; ninguém grava o outro Elo como autor da última mensagem. Novo teste (**Rules 26/26**). Publicar as Rules junto com o app;
  - "Online"/presença e o aviso de "chat aberto" para as notificações nativas só contam com o chat do casal aberto (não na lista).
- **Recanto, Fase 2 bloco C: guarda-roupa e loja semanal de skins** (detalhes em `docs/RECANTO-DO-ELO.md` §17):
  - botão **Guarda-roupa** na porta da casa: **Loja da semana** (1 skin por corpo, troca segunda 00:00 de Brasília, paga com moedas da fazenda) e **Guarda-roupa** (skin inteira ou misturar Cabeça/Corpo/Pernas/Pés);
  - skins: Rei 3.000, Astronauta 2.500, Tático 2.000 (homens); Galáctica 2.500, Soldado 2.000 (mulheres);
  - save ganha `skins` e `look.wear`; Rules aceitam `skins` (lista até 20), com teste (**Rules 26/26**).
- **Recanto: estações e loja viram na segunda 00:00 de Brasília** (antes viravam no sábado às 21h; `MONDAY_OFFSET_MS` em `shared/recanto.js`, o mesmo para a loja semanal).
- **Painel ADM com ferramentas de teste** (`src/admin/admin-tests.js`):
  - **Telas e comemorações (só na tela, nada grava):** chama muda de cor, dia completo das missões, conquista, conversa cheia (18 mensagens, reações, 3 não lidas), Elos amigos na lista de conversas, álbum com "Neste dia" (foto de 1 ano atrás), cápsulas (fechadas, abrindo hoje, abertas), "Rever avisos de uma vez" (apaga as memórias `elo_ach_seen_*`, `elo_caps_opened_*`, `elo_quests_seen_*`, `elo_flame_seen_*`) e "Recarregar" para voltar aos dados reais;
  - **Parceiro técnico (grava só no Sandbox `__admin_*`):** digitando por 10 s, ficar online, reagir ❤️ à sua última mensagem, mandar 3 mensagens;
  - **Recanto:** abrir pelo painel; nos Testes do jogo, **+1.000 moedas** e **Avançar 1 semana** (só nesta sessão: estação e loja semanal andam juntas).
- **Recanto, Fase 2 bloco C2: casa por dentro** (detalhes em `docs/RECANTO-DO-ELO.md` §18):
  - **entrar na casa**, com vista de cima e sem teto (paredes do lado da câmera baixam);
  - **4 casas compráveis** com moedas da fazenda (Casinha grátis, Chalé 5.000, Casa de campo 15.000, Casarão 40.000), cada uma com cômodos e fachada próprios;
  - **44 móveis** em 6 categorias, colocados num piso quadriculado: tocar para posicionar, girar, mover, guardar;
  - **o guarda-roupa virou móvel** (🪙 1.500): saiu da porta; as skins só abrem perto dele, dentro de casa;
  - modelos novos em `interior.glb` (482 KB); save ganha `house` e as Rules aceitam (com teste, **Rules 26/26**).
- **Recanto: mapa maior e mais bonito** (`src/recanto/scenery.js`, §19 do RECANTO-DO-ELO.md): área andável de ±17 para ±23, lago com píer e banco, postes que acendem à noite e mais árvores, flores e grama.
- **Recanto, bloco C3: casa no mapa, plantação que cresce, adubo, terrenos e construções** (§20 do RECANTO-DO-ELO.md):
  - a casa fica de pé no terreno: ao entrar pela porta o telhado some e as paredes da frente baixam, sem trocar de mapa;
  - plantação começa **3×3** e cresce em 6 níveis (🪙 150 a 🪙 4.000) pela placa da porteira;
  - **adubo** 🧪 (🪙 12) faz o pé crescer 2× mais rápido;
  - **2 terrenos à venda** (🪙 6.000 e 🪙 9.000): em cada um, construir uma casa ou uma plantação (até 3 casas);
  - **construções compradas** no lugar marcado: galinheiro, celeiro, silo, moinho, caixa d'água, galpão (por enquanto enfeite);
  - save com `field`, `plots`, `furn`, `builds` (o `house` antigo migra) e Rules atualizadas (Rules 26/26).
- **Recanto, bloco C5: animais** (§21 do RECANTO-DO-ELO.md):
  - galinhas (🥚) no galinheiro; vacas (🥛) e alpacas (🧶) num pasto novo ao lado do celeiro; o moinho foi para o oeste;
  - comprar na placa de cada construção; dar ração 🌾, coletar o produto e fazer carinho (♥ 0–5, um por dia);
  - mais ♥, mais chance de produto **dourado** (vale o dobro); ovo e leite também dão energia; tudo vende na caixa;
  - modelos animados de vaca e alpaca (Quaternius, CC0, 401 KB juntos); a galinha é feita no código;
  - save com `animals` e Rules atualizadas (Rules 26/26).
- **Recanto, bloco C4: ferramentas que melhoram** (§22 do RECANTO-DO-ELO.md):
  - bancada de ferramentas no Celeiro aberto: enxada (ferro, ouro), regador (médio, grande), semeadeira e foice;
  - as melhores trabalham 3 em linha ou 3×3 de uma vez (ex.: "Arar ×9"), com a área marcada no chão;
  - enxada melhor gasta menos energia por quadrado; regador maior leva até 80 de água;
  - save com `tools`, água até 80 e Rules atualizadas (Rules 26/26).
- **Recanto, bloco C6: máquinas** (§23 do RECANTO-DO-ELO.md):
  - oficina perto da caixa de venda: batedeira (🥚 → maionese), queijeira (🥛 → queijo), tear (🧶 → tecido), que vendem por mais que o produto cru;
  - o moinho agora mói colheita em ração;
  - produto dourado continua dourado; o silo mudou de lugar para não tapar a oficina;
  - save com `machines` e Rules atualizadas (Rules 26/26).
- **Recanto, bloco D1: portal novo e visita só de olhar** (§25 do RECANTO-DO-ELO.md):
  - portal redesenhado: aro enrolado no fio vermelho, redemoinho rosa, corações subindo; apagado quando não dá para visitar;
  - transição com o fio vermelho puxando o personagem e dois corações com os nomes que se aproximam;
  - visita à fazenda do parceiro sem gravar nada, com o dono acenando na porta e a faixa "Visitando a fazenda de…";
  - botão de ADM "Visitar fazenda de teste";
  - Rules: o parceiro do mesmo Elo pode ler `recanto/state` (Rules 27/27).
- **Recanto, bloco D2: ajudar na visita** (§26 do RECANTO-DO-ELO.md):
  - regar com carinho (planta cresce 25% mais rápido, coraçãozinho no quadrado) e carinho nos animais, com limite por dia;
  - Worker `recanto.visit` confere e guarda a ajuda em `recanto/visits` (sem mexer no save do dono); o jogo do dono aplica ao abrir e enquanto joga, uma vez só (`visitSeq`);
  - Worker 40/40, Rules 27/27.
- **Recanto, bloco D3: presentes, bilhetes e aviso de visita** (§27 do RECANTO-DO-ELO.md):
  - caixa de correio (bandeirinha quando tem presente) e placa de recados ao lado da casa;
  - quem visita deixa presentes do próprio inventário (5 por dia, até 10 cada) e bilhetes (3 por dia, 120 letras); o dono abre o correio e lê os recados;
  - notificação "Visita no Recanto" ao fim da visita, com a preferência nova "🌱 Recanto do Elo" (`recanto_visit`, app e Worker);
  - Worker 41/41, Rules 27/27.
  - correções depois do teste no PC de casa: o bilhete conta letras por caractere, então um emoji na 120ª posição não é mais cortado ao meio (teste do Worker atualizado); o painel do correio e da placa fica por cima da faixa "Visitando a fazenda de…".

### Para publicar (Etapa 5)
1. ✅ **Worker** (publicado em 08/12/2026, versão `fbab2d13`; anterior `96353b19`) (`npx wrangler deploy`): necessário para Bolsa em subcoleção, `inventory.migrate`, `moments.migrate`, `elo.renewInvite`, os Elos com ID aleatório, os duelos, o câmbio e a ajuda nas visitas do Recanto (`/recanto`: `recanto.exchange`, `recanto.visit`) e o cartão/mural das amizades (`social.refreshCard`, `setShare`, `post`, `react`).
2. ✅ **Índices** publicados em 08/12/2026; ⚠️ **TTL** não (precisa do plano Blaze, ver CONTEXTO §8) (`firebase deploy --only firestore:indexes`): índice `messages (type, timestamp)` e TTL de `notifications.expiresAt`. Pode ir antes do app.
3. **App** (web + APK), depois do Worker. ✅ Web publicada em 08/12/2026 (Pages por GitHub Actions, `main` = `1ff5135`). ✅ Recanto em BETA para todos e APK 0.9.2-rc2 (09/12/2026; câmbio por Elo Coins só no Sandbox de ADM durante a BETA). APK 0.9.2-rc1 publicado em 08/12/2026 (Release `v0.9.2-rc1`), assinado com chave nova: quem tem o APK antigo reinstala uma vez.
4. **Rules** (staging → produção), como na Etapa 3.

## 37.0-rc1 · Etapa 3 (Worker obrigatório + Rules fechadas)

### Worker
- `POST /elo`:
  - `elo.create`: o servidor gera o código.
  - `elo.join`
  - `elo.switch`: leva saldo, XP e personagem, e apaga o Elo vazio.
  - `elo.leave`: apaga as subcoleções, o convite, o perfil social, as amizades nos outros Elos, o vínculo dos dois perfis e a mídia no R2.
  - `elo.migrateLegacy`: economia, Chama e chat antigos de Elos com schema < 4.
- `/economy`:
  - `inventory.use`, `voucher.claim`, `voucher.review`
  - `quest.request`, `quest.cancel`, `quest.reject`

### App
- O Worker é **obrigatório**. Todos os fluxos locais de reserva foram removidos: compras, presentes, vales, temas, Chama, missões, amizades, criar/entrar/trocar/encerrar Elo e migrações antigas.
- Se o Worker publicado estiver desatualizado, o app mostra uma mensagem clara em vez de gravar direto.

### Firestore Rules (`database/firestore.rules`)
- Reescritas campo a campo. O resumo está em `docs/ETAPA3-PUBLICACAO.md`.
- A regra permissiva antiga foi guardada em `database/rules-history/firestore.rules.baseline-permissiva-2026-10-06`.
- Corrigido em relação ao candidato v5: no chat entre Elos, as mensagens liam `members` da própria mensagem (sempre negado).

### Testes
- `npm test` roda tudo:
  - `npm run check`: sintaxe de todos os arquivos como **ES modules**. `node --check` não detectava erros no `app.js`; achei um assim nesta etapa.
  - `npm run test:worker`: 23 cenários no emulador.
  - `npm run test:rules`: 17 cenários das Rules (fraudes negadas e uso normal permitido).

### Publicação
Veja `docs/ETAPA3-PUBLICACAO.md`. A ordem é:
1. Worker
2. App novo + atualização obrigatória
3. Rules no staging
4. Rules em produção

## 37.0-rc1 · Etapa 2 (backend no Worker + dados reorganizados)

### Economia no servidor (S3, E3)
- Novo `elo-economy-v37.js`: catálogo da Loja, preços de aparência, missões diárias e marcos da Chama. É a fonte **única** de preços, importada pelo app e pelo Worker.
- Worker `POST /economy`. O cliente pede a ação e o servidor confere preço e saldo e grava numa transação do Firestore:
  - `store.buy`, `store.gift`, `store.giftVoucher`
  - `theme.buy` (não cobra duas vezes), `theme.custom` (base + partícula, só na primeira vez)
  - `streak.checkin`: data local validada contra o relógio do servidor; os marcos são pagos uma vez por sequência e voltam a valer se a sequência recomeçar.
  - `quest.approve`: só o par aprova, a recompensa vem do catálogo e nunca é paga duas vezes.
- Corrigido: compras no mesmo milissegundo geravam o mesmo ID de inventário e itens pagos sumiam da Bolsa.
- Transição segura: se o Worker publicado ainda não tiver a rota, o app usa o fluxo antigo.

### Amizades entre Elos (S4)
- `socialProfiles/{código}`: perfil **público e mínimo** (`relationshipId`, `code`, `displayName`, `updatedAt`).
- Worker `POST /social`: `social.ensureProfile`, `social.request`, `social.accept`, `social.decline`, `social.cancel`, `social.remove`. O app não lê nem grava mais o documento de outro casal. Pedidos cruzados viram amizade direto, e Elos antigos sem perfil público continuam sendo encontrados pelo código.

### Chat (C1, C3)
- Presença (digitando/online) em `relationships/{id}/presence/{uid}`, fora do documento principal. Funciona com parceiro em versão antiga. O heartbeat só roda com o chat aberto.
- "Lido até" (`presence/{uid}.chatLastReadAt`) fica na nuvem: as não lidas aparecem iguais em todos os aparelhos.

### Testes
- `cloudflare-worker/test/*.emulator.test.mjs`: 17 cenários no emulador do Firestore, incluindo compras simultâneas, intrusos, recompensas forjadas, datas no futuro e códigos legados.
  ```powershell
  firebase emulators:start --only firestore --project demo-elo
  node --test cloudflare-worker/test/economy.emulator.test.mjs cloudflare-worker/test/social.emulator.test.mjs
  ```

### Ficou para depois
- Inventário como subcoleção (E2), Momentos no R2 (P2), novo ID aleatório de Elo/convite (S2) e busca do chat sem baixar tudo (C2). Os três primeiros mudam o formato dos dados e pedem atualização obrigatória dos dois aparelhos, então entram junto com a Etapa 3.

### Impacto nas Rules (Etapa 3)
- O Worker usa a conta de serviço e não passa pelas Rules. Os clientes podem ser **proibidos** de alterar `users.*.coins`, `users.*.xp`, `inventory`, `streak`, `stats.streak*`, `quests.*` com valor `completed`, `social.*` e `socialProfiles/*`.
- Clientes podem escrever em `presence/{uid}` apenas no próprio uid.
- Antes de fechar as Rules, é preciso tornar o Worker **obrigatório** (remover o fluxo antigo de reserva no app).

### Ordem de publicação
1. Worker: `cd cloudflare-worker; npx wrangler deploy`.
2. Web e APK: o app só começa a usar `/economy` e `/social` quando o Worker já responde.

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

## iPhone: teclado e piscadas (09/12/2026)
- Teclado: `src/ui/keyboard.js` + CSS no fim de `src/styles/runtime.css`. No iPhone, janelas com campo de texto (e as da fazenda) sobem para cima do teclado; o campo focado rola até aparecer. No Android nada muda (a tela já encolhe sozinha).
- Piscadas: relógio da chama (`#home-streak-countdown`) e foguinho com camada própria; brilho do foguinho sem `filter: blur`.
- Testado no navegador com teclado simulado (390×750): contagem regressiva e pedidos da fazenda ficam acima do teclado. Falta conferir num iPhone.

## Recanto no computador e rótulos (09/12/2026)
- Clique do mouse anda até o ponto e age no objeto clicado; botão direito prende o mouse para girar a câmera; rótulo pequeno em cima do objeto ao se aproximar (substitui o de baixo do botão). Detalhes em `docs/RECANTO-DO-ELO.md`.
- Câmera livre no computador (botão 🖱️ ou tecla C; Esc sai) e tutorial guiado do Recanto na primeira vez (Configurações → "Ver tutorial de novo").
- Entrada do Recanto: o boneco de blocos antigo não aparece mais antes do modelo 3D (fica invisível enquanto carrega e só aparece se o 3D falhar); na troca de roupa o personagem atual fica até o novo chegar.
- Chat no iPhone: a barra de digitação sobe junto com o teclado (o chat ocupa só a parte visível da tela, como no WhatsApp). Causa: regra antiga `height:100%` no chat `position:fixed` = tela inteira atrás do teclado.
- APK 0.9.2-rc3 (versionCode 43, mesma chave nova `13D2FB5E…`): Release `v0.9.2-rc3`, SHA-256 `9F1865C2…ADF4E`, 12.617.569 bytes; `android-version.json` aponta para ela.
- Notificações do chat no PWA (iPhone): mensagens do casal viram **uma notificação por conversa** (tag `elo-chat-{casal}`), com as últimas 6 mensagens e "Nome · N mensagens", como no WhatsApp; abrir a conversa limpa essa notificação. Com "esconder conteúdo", só conta as mensagens.
- Sem push de mensagem para quem está com a conversa aberta: o app grava `presence/{uid}.chatOpenAt` a cada 30 s com o chat do casal na tela (e 0 ao sair/esconder); o Worker pula o push se `chatOpenAt` tem menos de 50 s (`pushStatus: 'in_chat'`). Rules V37 aceitam `chatOpenAt`; se as Rules do servidor recusarem, o app volta a gravar só o "online". **Precisa publicar o Worker.**
- **Publicação concluída (09/12/2026):** Worker `e740968b` (sem push com o chat aberto), APK obrigatório (mínimo 43) e **Rules da V37 em produção**.
- Conversa entre casais: cada mensagem nova guarda **quem mandou** (`senderUid`, `senderPersonName` = primeiro nome). Mensagens do outro casal mostram "**Júlia** · Júlia & Pedro" no início de cada sequência (agrupadas por pessoa); do nosso lado, as do seu amor mostram o nome dele. Mensagens antigas continuam com o nome do casal. A lista de conversas mostra "Júlia: …". Rules: `senderUid` só o próprio, `senderPersonName` até 40 caracteres (teste novo no Rules).
- Responder pela notificação: já existe no APK (Android). No iPhone (PWA) não é possível: a Apple não permite botões nem campo de resposta em notificações de PWA.

## Login do Google no APK com a chave nova (09/12/2026)
- Sintoma: no APK 0.9.2-rc3 (e nos rc1–rc2), escolher a conta do Google não entrava. Causa: a chave nova de assinatura (`elo-release.jks`) não estava cadastrada no Firebase, então o Google recusava o login do app.
- Correção sem APK novo: SHA-1 `F6:FC:7B…E8:6A` e SHA-256 `13:D2:FB:5E…6F:C2` cadastradas no app Android `br.com.eloapp` do Firebase; `android/app/google-services.json` atualizado para os próximos APKs.


## Abertura do APK escura (09/12/2026)
- Sintoma: em celulares lentos, o APK abria numa tela branca (a abertura padrão do Capacitor, com um "X" azul) e ficava branco até o Elo carregar.
- Correção: abertura com fundo `#020617` (o mesmo da tela "Preparando seu Elo") e o ícone do Elo no centro (`drawable-xxhdpi/elo_splash_icon.png`, gerado do `ic_launcher_foreground`). Android 12+ usa `windowSplashScreenBackground`/`windowSplashScreenAnimatedIcon`; Android 11 ou anterior, `drawable/splash.xml`. Depois da abertura, o tema e o WebView (`backgroundColor` no `capacitor.config.json`) também ficam escuros, e o `index.html` pinta o fundo escuro antes do CSS chegar. As `splash.png` brancas saíram.
- Vale a partir do próximo APK (debug compilado aqui; falta conferir num celular lento).
- **Publicado (09/12/2026):** APK 0.9.2-rc4 (versionCode 44, chave `13D2FB5E…`), Release `v0.9.2-rc4` (pré-release), SHA-256 `CAF0DF1A…F3AD`, 12.607.645 bytes, gerado no notebook; `android-version.json` aponta para ela. Atualização opcional (mínimo continua 43).

## Recanto bloco E1 + E2: animações, andar/correr, câmera livre e qualidade Ultra (10/12/2026)
- **Animações novas** (Universal Animation Library do Quaternius, CC0, copiadas para o esqueleto do jogo por `npm run recanto:anims`): regar, plantar, colher, arar com enxada, pegar, abrir o correio, comer, sim/não, braços cruzados, sentar e levantar, pulo com impulso/ar/aterrissagem. Arquivos novos `public/recanto/models/{m,f}-anims-ual.glb`, carregados em segundo plano.
- **Ferramenta na mão** em cada ação (regador, enxada, foice, saquinho de sementes; `src/recanto/props.js`) e **caixote** com o emoji do item quando uma colheita ou produto está selecionado.
- **Andar e correr:** Shift corre no computador; no celular, botão "Andar/Correr" acima do joystick (salvo no aparelho).
- **Câmera livre:** arrastar gira para os lados e para cima/baixo, zoom maior, toque duplo volta ao normal, e a câmera desvia de paredes e telhados. Botão **Ver de frente** (tecla V) mostra o rosto e a skin.
- **Sentar** no banco do lago. Animais com mais variações paradas, galope e pulo de alegria com carinho.
- **Qualidade Ultra** (só por escolha; o Automático vai até Alto): oclusão de ambiente, brilho à noite nos lampiões e vagalumes, tom de cor, vinheta, sombra 4096 maior e mais grama. Pós-processamento em `src/recanto/post.js`, carregado só no Ultra. **Vento na grama** no Alto e no Ultra.
- Pacotes CC0 baixados para a Vila, NPCs e pesca (fora do repo, em `Elo-NEW/assets-quaternius/`): Medieval Village Pack, Ultimate Food Pack e Animated Fish Bundle. Detalhes em `docs/RECANTO-DO-ELO.md` §28.
- Testado no ADM Sandbox (1024×768 e celular deitado 740×360): ações com ferramenta, caixote, sentar, ver de frente, Ultra de dia/noite e dentro de casa, troca de qualidade ida e volta, botão Andar/Correr. Sem erros no console. Falta conferir num celular de verdade.

## Recanto: boneco com mais qualidade (10/12/2026)
- O personagem deixou de ser "facetado": as normais são suavizadas ao carregar, mantendo as quinas vivas (gola, sapato, aba do chapéu). Braços, rosto, cabelo e roupa ficam lisos.
- Luz própria dos personagens: material com mapa de ambiente suave, que dá volume de todos os lados (o rosto não fica escuro com o sol atrás). A força acompanha o dia e a noite. Coroa, armaduras e peças sci-fi agora parecem metal. O mundo continua igual.
- Testado no ADM Sandbox: dia, entardecer e noite; homem, mulher, rei e sci-fi; Baixo/Alto/Ultra, com troca ida e volta. Sem erros novos no console. Detalhes em `docs/RECANTO-DO-ELO.md` §28.4.
- Desenho da Vila (E3) para aprovar em `docs/RECANTO-DO-ELO.md` §28.5.

## Recanto: rosto, enxada, começo mais rápido e Akai Ville (10/12/2026)
- **Rosto desenhado:** olhos grandes com brilho, sobrancelhas na cor do cabelo, bochechas e boca; pisca sozinho e sorri ao acenar e colher. As sobrancelhas duras de alguns modelos (fazendeiro, rei, bruxa, sci-fi) foram tiradas. `src/recanto/face.js`.
- **Arar de verdade:** animação nova feita no jogo, com as duas mãos no cabo, a enxada subindo acima do ombro e batendo no chão à frente. `src/recanto/hoe-anim.js`.
- **Culturas rápidas** para quem está começando: Trigo (5 min), Amora (10 min) e Arroz (20 min), baratas e com pouco lucro. `crops.glb` refeito.
- **Fazenda nova já plantada:** o 3×3 começa maduro (trigo e amora), com **20 moedas** (eram 150) e sem sementes. Um cartão de **primeiros passos** ensina colher → vender → comprar sementes → plantar → regar.
- **Akai Ville (bloco E3):** vila nova no fim da estrada da fazenda (portão com placa e tela curta de viagem). Praça com fogueira, estalagem, torre do sino, casas, ferreiro, moinho, estábulo e lago com píer. **Feira** com preço do dia (2 itens +20–40%, 1 item −20%) e **mural** com 3 encomendas da semana, com prêmio em moedas da fazenda. À noite as janelas acendem e o sino toca às 6h, 12h e 18h. Modelos em `public/recanto/models/vila.glb` (`npm run recanto:vila`).
- **Rules:** campo novo `vila` no documento da fazenda (semana do mural e entregas), com teste novo em `rules.test.mjs`.
- **Publicado em 10/12/2026 (notebook, a partir de `bca31eb`):** Rules em produção (campo `vila` + a regra `senderUid`/`senderPersonName` do chat, que estava no `main` desde `5ecc161` mas ainda não tinha ido para o servidor) e Worker `1cc9546d` (aceita presentes de visita com as culturas rápidas). Antes: Worker 41/41 e Rules 27/27 no emulador. Rotas do Worker conferidas (401 sem login, nenhuma 404). 
- **App publicado em 10/12/2026:** web (`main` avançou de `d1a1e38` para `8490c15`, fast-forward da `feat/etapa5`; GitHub Pages run 48557481166) e **APK 0.9.2-rc5** (versionCode 45, chave `13D2FB5E…`), Release `v0.9.2-rc5` (pré-release), `app-android-release-0.9.2-rc5.apk`, SHA-256 `B0285324…2F44`, 13.774.875 bytes, gerado no notebook; `android-version.json` aponta para ela. Atualização opcional (mínimo continua 43).
- Testado no ADM Sandbox (1100×650): rostos em 15 cabeças, enxada nos dois corpos, fazenda nova do zero até o fim dos primeiros passos, ida e volta da vila, feira vendendo com bônus, mural entregando aos poucos e recebendo o prêmio, vila de dia e de noite, salvar e recarregar. Sem erros no console. Detalhes em `docs/RECANTO-DO-ELO.md` §28.5–§28.7.

## Android em React Native — 10/12/2026

Primeiro fluxo em `mobile/`, com telas de entrada, início e conta. O app usa Google Sign-In nativo e a autenticação do projeto Firebase do ELO. Para desenvolver, execute `npm ci` e `npx expo run:android` em `mobile/`, com o SDK Android e JDK configurados. A assinatura de desenvolvimento precisa estar cadastrada para o pacote br.com.eloapp no Firebase. Esta etapa ainda não inclui os dados do casal nem o Recanto.

A tela Nosso Elo do Android lê o vínculo, nomes, data e sinergia pelo Firestore nativo. As assinaturas são encerradas em segundo plano; dados em cache são identificados na tela.

Android — Hoje no Elo mostra o humor diário de cada pessoa e permite registrar ou alterar o próprio humor com o mesmo formato do PWA. A tela reaproveita a assinatura do casal.

Android — A tela Nosso Elo ganha a contagem regressiva do casal: criar, editar, remover e escolher um dos mesmos oito ícones do PWA. A gravação usa o documento compartilhado do relacionamento, com data validada antes de enviar e atualização pelo snapshot já assinado. O piloto também fixa o Firebase BoM 34.19.0 pelo plugin do Expo, compatível com o Kotlin 2.2 do SDK 58 enquanto estiver no Firebase React Native v27. O BoM 35 exige Kotlin 2.4 e falha na compilação do Expo 58; rever essa fixação ao atualizar o SDK e o compilador Kotlin.

## Correção — aviso de novidades recorrente (10/12/2026)
- O aviso passa a ser curto e marca a versão como vista assim que é exibido, mesmo se a pessoa fechar tocando fora ou sair do app.
- As notas da versão 37.1 resumem as atualizações recentes do Recanto. Para cada novo resumo, atualizar `ELO_WHATSNEW_VERSION` e `ELO_RELEASE_NOTES` em `src/core/version.js`; cada versão aparece uma vez por conta e plataforma.

## Perfil — estabilidade do criador de personagem (10/12/2026)
- Se a API do DiceBear falhar, o criador reaproveita o esquema salvo mesmo depois que o cache expira; a tentativa de rede tem limite de 6 segundos.
- A prévia ignora respostas de imagem antigas quando a pessoa muda as opções rapidamente, evitando o personagem voltar para uma seleção anterior.

## Recanto — enquadramento frontal do personagem (10/12/2026)
- O botão de câmera frontal aproxima e mira na altura do rosto, deixando a face visível sem depender do nível Ultra.

## Recanto — primeira leva de personalidade dos animais (10/12/2026)
- Cada animal recebe um temperamento estável derivado do nome: curiosa, brincalhona, carinhosa ou tranquila. O temperamento muda o ritmo dos passeios, as animações de descanso e a reação ao carinho.
- O estado é calculado sem acrescentar campos ao save ou alterar as Rules.

## Recanto — personalização externa do quintal, E7 (10/12/2026)
- Catálogo inicial com 11 itens de flores, plantas, pedras e caminhos, reaproveitando modelos do pacote `nature.glb` já instalado.
- No modo Meu quintal, os objetos podem ser comprados com moedas da fazenda, posicionados por todo o mapa jogável, girados, movidos ou guardados.
- O save ganha `garden` (itens colocados e estoque), com migração de saves existentes; `database/firestore.rules` aceita o campo com limites de tamanho.
- **Controles corrigidos:** prévia fantasma e seleção com contorno/alças; clique/toque ou arraste e solte coloca, itens existentes podem ser arrastados para mover, e **R** ou **Girar** rotaciona. A grade de células de 0,5 m cobre o mapa jogável. O ponteiro não gira a câmera durante a colocação.
- A faixa informa a causa do bloqueio (limite do mapa, casa, plantação, obstáculo, outro objeto ou personagem perto), em vez de repetir apenas “não cabe”.
- Build do app conferido. Falta validar a interação no ADM Sandbox e no aparelho, além do emulador de Rules; a branch `feat/etapa5` contém a correção.

## Recanto — cantinho de fotos em Akai Ville, E9 (10/12/2026)
- Akai Ville ganha um cenário de foto original em madeira com painel ilustrado, flores e fio vermelho.
- Interagir posiciona o personagem de frente para a câmera. O painel permite escolher sorriso, aceno ou pose sentada, além de alternar entre corpo todo, retrato e rosto.
- **Limpar tela** esconde a HUD para a captura de tela do aparelho; não há gravação nem envio de imagem pelo jogo.
- Ao sair, o jogo restaura a posição e a câmera anteriores. **Pendente:** validar no ADM Sandbox e em aparelho; código permanece local, sem build ou testes nesta etapa.

## Perfil e Recanto — criador e rosto configuráveis (10/12/2026)
- O criador do Perfil agora separa rosto, aparência e roupas em abas. Alternar abas não suja o perfil, e uma resposta antiga ao carregar as opções do Avataaars não sobrescreve a edição atual.
- A aba Rosto do guarda-roupa permite ajustar tons de pele e olhos, expressão, boca, sobrancelhas, sardas e blush. A personalização fica salva na fazenda.
- O personagem 3D usa as cores escolhidas e agora desenha óculos e lentes escuras no rosto.
- **Pendente:** validar no ADM Sandbox e em aparelho; código permanece local, sem build ou testes nesta etapa.

## Recanto — catálogo ampliado de personagens e skins (10/12/2026)
- A loja semanal passa a ter 19 skins compráveis, 10 masculinas e 9 femininas, reaproveitando os modelos GLB já presentes no app.
- Qualquer skin do catálogo pode compor cabeça, corpo, pernas ou pés; IDs e arquivos ficam relacionados pelo catálogo compartilhado para manter loja e renderizador alinhados.
- A lista continua abaixo do limite de 20 skins da regra do Firestore, que não precisou mudar.
- **Pendente:** conferir cada combinação de peças no Sandbox e em aparelho; código permanece local, sem build ou testes nesta etapa.

## Recanto — movimento leve das roupas por qualidade (10/12/2026)
- O tecido recebe movimento secundário amortecido no shader do personagem, sem simulação por vértice na CPU.
- Só fica ligado no Alto e Ultra. No Alto, Configurações permite desligar apenas esse efeito; no Ultra, permanece ligado.
- A preferência do Alto é salva no aparelho e preservada junto com o nível de qualidade.
- **Pendente:** medir fps e conferir movimentos no Sandbox e em aparelho; código permanece local, sem build ou testes nesta etapa.

## Recanto — moradores e pedidos da Akai Ville, E4 (10/12/2026)
- Cinco moradores originais circulam pela vila entre 6h e 22h e descansam à noite. Cada um tem aparência, função, falas, rota, gostos e pedido semanal.
- Conversar uma vez ao dia, entregar um presente diário e concluir o pedido semanal aumenta amizade até cinco corações; os pedidos pagam moedas da fazenda.
- O estado da vila agora mantém amizade e limites diários/semanais. `database/firestore.rules` aceita os mapas de apenas cinco moradores.
- **Pendente:** validar as Rules no emulador, as interações no ADM Sandbox e o desempenho em aparelho; código e Rules permanecem locais, sem build ou testes nesta etapa.

## Recanto — Trio da Colheita na estalagem, E5 (10/12/2026)
- A estalagem da Akai Ville abre um minigame próprio de combinar três peças, em tabuleiro 7×7 com cascatas e 12 trocas por rodada.
- Rodadas a partir de 150 pontos pagam 50 moedas; 300 pontos pagam 80. O limite compartilhado entre minigames é 200 moedas por dia, salvo em `vila`.
- **Pendente:** validar controles de toque, combinações, recompensas e persistência no Sandbox e em aparelho; Rules e código permanecem locais, sem build ou testes nesta etapa.

## Recanto — pesca no píer, E6 (10/12/2026)
- O píer da Akai Ville abre uma rodada de três arremessos. A boia indica a mordida por um intervalo curto; cada peixe fisgado rende 30 moedas.
- A pesca compartilha com o Trio da Colheita o mesmo limite diário de 200 moedas salvo em `vila`.
- **Pendente:** conferir posição do píer, tempo de reação, encerramento e limite diário no Sandbox e em aparelho; código permanece local, sem build ou testes nesta etapa.

## Recanto — pega-pega no galinheiro, E6 (10/12/2026)
- No painel do galinheiro, a pessoa pode iniciar 25 segundos de pega-pega. As galinhas fogem quando alguém se aproxima; correr ajuda a alcançá-las e a ação de perto as pega.
- Cada galinha vale 20 moedas; o prêmio usa o limite diário compartilhado dos minigames. As galinhas voltam ao cercado ao terminar a rodada.
- **Pendente:** validar alcance, fuga e retorno dos animais no Sandbox e em aparelho; código permanece local, sem build ou testes nesta etapa.

## Recanto — memória a dois no gazebo, E6 (10/12/2026)
- O gazebo abre um jogo da memória para duas pessoas revezarem no mesmo aparelho, com oito pares e pontuação individual.
- Quem vence recebe 40 moedas; empate paga 20. A recompensa usa o limite diário compartilhado entre Trio, pesca e pega-pega.
- **Pendente:** validar turnos, cartas, empate e recompensa no Sandbox e em aparelho; código permanece local, sem build ou testes nesta etapa.

## Recanto — save na conta e câmbio destravados (12/12/2026)
- **Causa do câmbio quebrado (issues #2, #11 e #12):** a fazenda da `feat/etapa5` grava `garden` e os campos novos de `vila`, que as Rules publicadas (`bca31eb`) recusam. O jogo parava de salvar em silêncio e o Worker conferia a fazenda antiga da conta. Reproduzido no emulador com as Rules publicadas; com as Rules novas, a troca de 2 Elo Coins funcionou de ponta a ponta (jogo, emulador e código do Worker).
- **Save:** uma recusa ou erro não desliga mais a gravação. O jogo tenta de novo em 15 s, 30 s e depois a cada 60 s, e assim que a internet volta. Sem resposta em 8 s, o save conta como fora do ar (antes ficava esperando para sempre). O motivo vai para o console.
- **Aviso no HUD:** "Não salvou na conta" aparece no topo enquanto o save falha; tocar tenta na hora. Configurações ganhou "Tentar salvar agora".
- **Câmbio:** só chama o Worker se a fazenda chegou à conta; se não chegou, explica o motivo e volta sozinho quando o save voltar. A tela mostra quantas moedas não entram na troca e por quê.
- **Testes das Rules** usam a fazenda que o app monta (`newFarmState` e `migrateFarmState`): um campo novo sem Rule agora quebra o teste. Com as Rules publicadas, os 2 testes novos falham; com as da branch, passam.
- **Organização:** o formato da fazenda saiu de `farm-state.js` para `farm-model.js` (sem Firebase) e as novas tentativas ficam em `cloud-save.js`. Novo comando `npm run test:unit` (7 testes, sem emulador), que também entra no `npm test`.
- **Testes:** Rules 29/29, Worker 41/41, unitários 7/7, sintaxe e build.
- **Pendente:** publicar as Rules (elas continuam aceitando o save da versão publicada, então podem ir antes do app) e repetir a troca no Sandbox de ADM.

## Recanto — o jogo não grava mais por cima da fazenda da conta (12/12/2026)
- **O bug:** num aparelho sem cópia local (novo, reinstalado ou com dados limpos), se a conta não respondesse em 3,5 s o jogo criava uma fazenda nova e, segundos depois, gravava por cima da antiga. Num aparelho com cópia velha, a internet ruim na abertura fazia o mesmo com o que foi jogado em outro aparelho. A versão publicada (`8490c15`) tem esse problema.
- **Sem ler a conta, não começa do zero:** sem cópia no aparelho, o jogo espera até 12 s e, se não der, mostra "Não deu para abrir sua fazenda" com "Tentar de novo". Com cópia, espera até 5 s e abre com ela, mas confere a conta antes da primeira gravação. A espera ganhou a tela "Abrindo sua fazenda…".
- **Cada aparelho sabe quais versões da conta já viu ou enviou** (`src/recanto/farm-sync.js`, guardado em `elo_recanto_sync_v1_<uid>`). Se a conta tem uma versão desconhecida, nada é gravado: o HUD mostra "Outra fazenda na conta" e, ao tocar ou reabrir, a pessoa escolhe entre as duas (`src/recanto/farm-gate.js`). "Decidir depois" não apaga nada.
- **Uso normal não muda:** um aparelho só, pessoa nova com internet, visita pelo portal, câmbio e aparelhos de antes deste controle abrem sem pergunta.
- **Testes:** 10 novos sem emulador (17 no total). No navegador, com o emulador: aparelho novo sem internet, dois aparelhos (as três respostas), pessoa nova, ida e volta pelo portal, câmbio e internet lenta.
- **Limite conhecido:** com o jogo aberto ao mesmo tempo em dois aparelhos, ambos com internet, ainda vale a última gravação.
- **Pendente:** conferir num celular de verdade e publicar.

## Correção do save do Recanto (0.9.2-rc6)
Só a correção da `feat/etapa5` (`7f8b14d` e `19aa02b`), sem as novidades de lá. Não muda as Rules nem o Worker.
- **A fazenda da conta não é mais apagada:** num aparelho sem cópia local (novo, reinstalado ou com dados limpos), se a conta não respondesse em 3,5 s o jogo criava uma fazenda nova e gravava por cima da antiga. Agora ele espera até 12 s e, se não der, mostra "Não deu para abrir sua fazenda" com "Tentar de novo".
- **Dois aparelhos:** com cópia no aparelho o jogo abre sem internet, mas confere a conta antes da primeira gravação. Se ela tiver uma fazenda que o aparelho não conhece, nada é gravado e a pessoa escolhe entre as duas.
- **O save não trava mais:** uma gravação recusada desligava o save na conta até fechar o jogo. Agora ele tenta de novo (15, 30 e 60 s, e quando a internet volta) e o HUD avisa enquanto a fazenda estiver só no aparelho.
- **Câmbio:** só troca se a fazenda acabou de ser salva na conta.
- **Arquivos:** `farm-model.js` (formato da fazenda, que saiu de `farm-state.js` sem mudança), `cloud-save.js`, `farm-sync.js` e `farm-gate.js`, em `src/recanto/`.
- **Testes:** unitários 17/17 (`npm run test:unit`, novo), Worker 41/41, Rules 28/28 com as Rules publicadas.
- **Limite conhecido:** com o jogo aberto ao mesmo tempo em dois aparelhos com internet, ainda vale a última gravação.

## Recanto — controles do PC, HUD, moradores da vila e banco do lago (12/12/2026)
- **PC, mouse (issue #3):** clicar no chão não anda mais. O **botão direito usa a ação** de onde a pessoa está, como o Enter, também na câmera livre e com o botão esquerdo segurado. Girar a câmera é arrastar com o esquerdo; segurar o direito não prende mais o mouse. Tutorial e cursor ajustados. O celular não muda.
- **HUD (issue #6):** a barra branca no canto era o painel "Primeiros passos" vazio: a classe `is-hidden` não tinha regra no CSS, e ele cobria o botão de voltar e a energia em todas as larguras. O fps encostava na engrenagem e ficava embaixo do "Decorar"; "Correr" invadia o joystick; e o painel de passos, quando aberto, cobria a energia. Conferido sem nenhuma sobreposição em 1920×950, 1280×720, 1024×600, 800×450, 915×412 e 667×340, na fazenda, com o botão da casa e com os passos abertos.
- **Moradores (issue #8):** eles eram escondidos das 22h às 6h, e o diálogo fazia outra conta do horário. Agora a conta é uma só (`recantoVillagerSlot`) e ninguém some: **das 22h às 6h os cinco ficam em volta da fogueira da praça**, virados para o fogo, e dá para conversar, presentear e entregar pedidos a qualquer hora.
  - Os pontos antigos ficavam dentro de prédios (estalagem, ferraria, gazebo, água) e o caminho atravessava paredes. Os novos são livres e em linha reta sem obstáculo. Num dia inteiro simulado, 20 mil posições conferidas: nenhuma dentro de prédio, nenhuma invisível.
  - Lina e Nami não tomam mais o lugar das ações "Cantinho de fotos" e "Pescar no píer".
  - Ao entrar na vila, cada um já está no lugar do horário.
- **Banco do lago (issue #9):** ao sentar, a animação descia só o quadril e as pernas ficavam na altura de quem está em pé (neste esqueleto elas são presas no "Body"). As pernas agora descem junto (`legsFollowHips`), o quadril vai para o meio do assento e as coxas apoiam nele, nos dois corpos. Entrada e saída deslizam, e levantar deixa a pessoa na frente do banco, fora da colisão. A posição do banco fica num lugar só (`LAKE_BENCH`).
- **Testes:** unitários 20/20 (3 novos da vila), Worker 41/41, Rules 29/29, sintaxe e build. No navegador: mouse, teclado, toque, vila nos quatro turnos e banco com os dois corpos.
- **Vistos no caminho e não corrigidos:**
  - o "Cantinho de fotos" enquadra só o rosto mesmo em "Corpo todo", porque o estábulo fica entre a câmera e a pessoa; e a pose "Sentado" não tem assento.
- **Pendente:** conferir num celular de verdade e a câmera livre num navegador comum (o painel embutido não prende o mouse).

## Recanto — pernas no chão em todas as ações (12/12/2026)
- A correção das pernas do banco vale agora para todas as animações da UAL: plantar, colher, arar, jogar, abrir, cair do pulo. Ao plantar, o pé subia até 0,56 m; agora a sola fica no chão (sobra de até 8 cm por um instante ao colher e ao cair).
- **Testes:** posição da sola medida pelos vértices em 11 animações e conferência visual; unitários 20/20, sintaxe e build. Worker e Rules não mudaram.

## Recanto — personagens novos, proporção "jovem" (12/12/2026)
- **Boneco próprio do jogo (issue #10):** cabeça grande, olhos de anime, sombra de desenho em dois tons e contorno fino. Entre as duas proporções mostradas, o usuário escolheu a "jovem". Vale para o jogador, o dono da fazenda visitada e os cinco moradores da vila.
- **Guarda-roupa do avatar inteiro refeito**, para homem e mulher: 11 cabelos e acessórios de cabeça, 6 roupas, 3 barbas e 3 óculos, todos seguindo as cores do avatar. O rosto usa os mesmos olhos, bocas, sobrancelhas, sardas e bochechas do criador.
- **As 19 skins da loja continuam com o modelo antigo.** Quem veste qualquer parte de skin aparece no corpo antigo até elas serem refeitas.
- **Animações:** as 30 (incluindo a enxada) foram refeitas para o corpo novo, com a sola no chão e o quadril no assento do banco.
- **Luz forte de perto:** a fogueira tinge o boneco sem estourar a cor da pele.
- **Peso:** cerca de 7 a 13 mil triângulos por personagem, mais a mesma malha de novo para o contorno, que some a 13 m da câmera (o modelo antigo tinha cerca de 6,6 mil). São 3 desenhos por personagem em vez de 9 ou 10. Os arquivos somam 1,8 MB.
- **Arquivos:** `src/recanto/character-elo.js`, `face-elo.js` e `elo-catalog.js`; geradores em `scripts/characters/`, `npm run recanto:characters` e `npm run recanto:characters-anims`.
- **Testes:** sintaxe, build e unitários 20/20. No navegador: guarda-roupa completo nos dois corpos, expressões, colher, plantar e regar pelo botão do jogo, arar e caixote em pose, banco do lago, vila de dia e de noite, troca para uma skin e de volta, e qualidades Baixo, Médio e Ultra. Worker e Rules não mudaram.
- **Pendente:** conferir num celular de verdade (fps na vila) e refazer as 19 skins no estilo novo.

## Recanto — catálogo de 160 skins e loja com fotos (12/12/2026)
- **80 temas para os dois corpos (160 skins)**, no estilo do boneco novo. As 19 antigas foram refeitas e os ids continuam os mesmos: quem já comprou não perde nada. Grupos: festa e romance, fazenda e aventura, bichinhos, fantasia, história e lendas, profissões, Brasil e esporte, futuro, datas e estações, dia a dia.
- **Loja:** 6 temas por semana (antes, uma skin por corpo), os mesmos para os dois corpos, para o casal combinar. Cada skin tem foto, e o catálogo completo aparece por categoria, com preço e "volta em N dias". Cada tema volta em no máximo 14 semanas.
- **Guarda-roupa:** grade com fotos, para o visual inteiro ou só cabeça, corpo, pernas ou pés. A saia dos vestidos vai com as pernas.
- **Skin que não baixa** (sem internet) não derruba o personagem: aquela parte fica com a roupa do avatar.
- **Saia longa** agora cai do joelho para baixo quando a pessoa senta (também nos vestidos do avatar).
- **Painéis laterais** (guarda-roupa, móveis, quintal) cabem na tela e rolam; antes uma lista longa passava da altura da tela. Os botões "Decorar" e "Meu quintal" não ficam mais por cima dos painéis.
- **Vitrine do ADM** mostra as skins novas, um grupo por vez.
- **Rules:** o limite de skins no save passou de 20 para 300 (publicadas em 12/12/2026).
- **Peso:** modelos do boneco novo e das skins 8,1 MB e miniaturas 0,9 MB; o jogo só baixa o que a pessoa veste ou vê. No APK entra tudo.
- **Testes:** unitários 27/27 (7 novos: catálogo × arquivos, loja da semana, montagem do personagem), Worker 41/41, Rules 29/29, sintaxe e build. No navegador: todos os temas em foto, compra, mistura de partes, andar, correr, sentar, trabalhar, noite, painel em pé e deitado.
- **Conferido também na bancada:** pesca, Trio da Colheita, memória a dois e pega-pega rodam do começo ao fim, pagam certo e respeitam o teto de 200 moedas por dia; a construção do quintal compra, gira, coloca e salva.
- **Pendente:** celular de verdade; conversa, presente e pedido dos moradores. (O cantinho de fotos, quebrado nesta altura, foi consertado na seção abaixo.)

## Recanto — cantinho de fotos consertado (12/12/2026)
- **Causa:** o palco tinha sido montado encostado no estábulo e virado para ele. A câmera encontrava a parede e era empurrada para cima da cabeça da pessoa.
- **Lugar novo:** entre o portão e a feira, de frente para quem chega, com a frente livre. O palco agora tem colisão (antes dava para atravessar).
- **Câmera própria:** fica na altura da pessoa, em vez de filmar de cima. "Corpo todo", "Retrato" e "Rosto" calculam a distância pela parte da tela que os botões não cobrem. Arrastar gira um pouco, sem sair da frente do painel.
- **Sentado:** aparece um banquinho, só nessa pose. Os pés não afundam mais no palco.
- **Celular deitado e computador:** os botões ficam ao lado, e não por cima da pessoa.
- **Noite:** o palco é iluminado enquanto a foto está aberta; a luz volta para a fogueira ao sair.
- **Limpar tela:** o botão que sobra no canto some aos poucos para não sair na foto.
- **Testes:** sintaxe, build e unitários 27/27. No navegador: três poses, três enquadramentos, 812×375, 1280×720 e 390×844, dia e noite, chapéu alto e fantasia com plumas, câmera girada ao limite, sair pelo botão e sair da vila com a foto aberta. **Falta o celular de verdade.**

## Rules publicadas (12/12/2026)
- No ar a partir de `026e17c`: `garden` (quintal), campos novos de `vila` (amizade, presentes, pedidos e limite diário dos minijogos) e até 300 skins no save.
- Só acrescentam permissões: a versão publicada do app (0.9.2-rc6) continua salvando como antes.
- Conferido: as Rules do ar foram comparadas antes (iguais a `bca31eb`) e depois (iguais às da branch); Worker 41/41 e Rules 29/29 no emulador.
- Site, APK, Worker e índices não mudaram.

## Recanto — tela de skins, câmera e nomes dos animais (13/12/2026)
- **Tela de skins nova** (guarda-roupa da casa): o personagem aparece grande num pedestal, de frente, e gira ao arrastar ou com as setas. Tocar numa skin mostra a prévia nele, sem gastar nada; o botão grande embaixo compra ou veste. Abas **Loja**, **Catálogo**, **Minhas** (inteira ou por parte) e **Rosto**.
  - O cartão e o fundo mudam de cor pela raridade (Comum, Rara, Épica, Lendária), que sai do preço: até 1.900, de 2.000, de 2.500 e de 3.000 moedas em diante.
  - Usa o mesmo renderer do jogo (a fazenda para enquanto a tela está aberta). Código em `wardrobe.js` e `wardrobe-stage.js`; saiu o painel antigo do `game.js`.
- **Câmera (computador):** segurar o botão **direito** e arrastar gira de novo. Clicar com o direito continua sendo a ação, agora ao soltar o botão.
- **Câmera (computador e celular):** girar em puxões rápidos não faz mais a vista voltar sozinha ao padrão. Só dois toques parados voltam.
- **Câmera livre (tecla C):** uma tela aberta solta o mouse e, ao fechar, o modo volta sozinho. Também continua ligado ao atravessar o portal. Se o navegador não deixar prender de novo, um aviso pede um clique na tela. Esc continua saindo do modo.
- **Nomes dos animais:** quem compra escolhe o nome (com sugestão e sorteio), e o lápis no painel troca o nome de quem já mora lá. Até 14 letras, sem repetir na mesma fazenda, porque a visita e o Worker acham o animal pelo nome. A personalidade passa a ser guardada no animal (`t`) e não muda com o nome.
- **Testes:** sintaxe, build, unitários 33/33, Worker 41/41 e Rules 29/29 (as Rules não mudaram). Na tela: computador e celular deitado (812×375), no Médio e no Ultra; a câmera livre e os botões do mouse num Edge de verdade, com cliques e teclas reais.
- **Falta:** celular de verdade; câmera livre ao atravessar o portal.

## Recanto — aba "Personagem" no guarda-roupa (13/12/2026)
- **Pedido:** tirar o bigode, trocar a cor do cabelo e ter bastante opção. O visual nascia do avatar e só o rosto podia mudar.
- A aba **Rosto** virou **Personagem**, com Cabelo, Rosto, Barba, Roupa, Óculos e Corpo. Cada escolha já vale; **Desfazer** volta uma por uma (até 40), **Sortear** monta um visual e **Igual ao avatar** refaz o do app.
- **Novos:** 10 cabelos (careca, raspado, franja de lado, topete, espetado, moicano, ondulado, rabo de cavalo, maria-chiquinha e tranças; agora são 21), 3 barbas (comprida, cavanhaque e bigode curvado; agora são 6), 2 óculos (quadrado e coração; agora são 5), cor do calçado, cílios, sombra, batom e 7 detalhes de rosto (pinta, cicatriz, curativo, corações, estrelas, listras e gatinho).
- **Cores:** paleta pronta e **Outra cor** (matiz, força e luz) para cabelo, barba, olhos, pele, roupa, calçado, armação, batom e sombra.
- **Barba da cor do cabelo** acompanha o cabelo quando ele muda.
- **Corpo** pode mudar depois (homem/mulher); as skins de cada corpo continuam guardadas.
- **Careca e raspado** com chapéu ou capuz não ganham mais cabelo por baixo.
- **Save:** `look` passa por `cleanLook` (só valores conhecidos). As Rules não mudaram.
- **Testes:** sintaxe, build e unitários 37/37. Na tela, num Edge de verdade com cliques reais (1280×720 e 812×375): tirar o bigode, trocar a cor, cor livre, desfazer, sortear, roupa, trocar de corpo, fechar e conferir o que foi salvo. **Falta:** celular de verdade.

### Loja, melhorias, óculos, cabelos e sons (13/12/2026, `feat/etapa5`, não publicado)
- **Loja da fazenda** em cinco abas, com melhorias permanentes, adubo da sorte, semente surpresa, aspersor, estufa e árvores frutíferas (`docs/RECANTO-DO-ELO.md` §28.21). Rules novas para os campos `perks` e `gear` e energia até 150, publicadas em 13/12/2026.
- **Esc** não sai mais da tela cheia nem do Recanto: só fecha o menu aberto. **F11** entra e sai da tela cheia.
- **Óculos** refeitos (9 modelos), **19 cabelos novos** em grupos e fios no cabelo.
- **Prévia e fotos** do guarda-roupa com o dobro da resolução.
- **Vozes** de galinha, vaca e alpaca, geradas no aparelho.
- No plano (`docs/PLANO-RECANTO-VIVO.md`): skins com cara de Paint e partes da casa que mudam de lugar.
- **Achado, sem corrigir:** `sendVisitHelp` (`src/recanto/visit.js`) não envia `gift` nem `note`, embora o Worker aceite. Presente de visita volta para quem mandou e bilhete se perde, desde `d01ab35`.

### Visita, sons, skins e casa (13/12/2026, `feat/etapa5`, não publicado)
- **Corrigido: presentes e bilhetes da visita não chegavam.** O jogo tirava o presente de quem deu e não mandava nem ele nem o bilhete ao servidor. Agora manda, e o que o servidor recusar volta para quem deu. As frutas novas só são aceitas como presente depois de publicar o Worker.
- **Sons gravados** no lugar dos sintéticos: vaca, galinha, alpaca, passos na grama, na madeira e na pedra, pulo, queda, arar, plantar, regar, encher, colher e comer (`docs/RECANTO-DO-ELO.md` §28.24, com os créditos).
- **Skins:** estampas lisas, tecido com costura, dobra e sombra, e peças refeitas (§28.25).
- **Casa editável:** porta, passagens e janelas mudam de lugar; piso e papel de parede por cômodo; cores de fora e do telhado (§28.26). Não precisa de Rules novas.
- **Câmera dentro de casa** não chega mais perto do personagem quando uma parede é refeita.
- Testes: 53 unitários, Worker 41/41 e Rules 30/30.

### Casas por fora e o cavaleiro novo (13/12/2026, `feat/etapa5`, não publicado)
- **Casas:** as quatro ganharam fachada própria, porta que abre, fumaça na chaminé e luzes à noite. O casal escolhe também a cor da porta e das venezianas (`docs/RECANTO-DO-ELO.md` §28.28).
- **Janelas na frente** por padrão, com cortina por dentro. Mudar a porta de lugar empurra a janela que estava no caminho.
- **Cavaleiro e Cavaleira** refeitos no Blender, como amostra do estilo para as outras skins (§28.27).
- **Ferramenta nova:** Blender 4.5 LTS, só para gerar modelos. `npm run recanto:painted` e `npm run recanto:houses`.
- Save: campo `c` na planta da casa. Não precisa de Rules nem de Worker novos.
- Testes: 55 unitários, Worker 41/41 e Rules 30/30. Na tela, em Edge de verdade, nos quatro níveis de qualidade e em 812×375. **Falta:** celular de verdade.

### Fazenda em Blender e lagos do Recanto (13/12/2026, feat/etapa5)

- Casas com cortina mais próxima da parede. Construções rurais, equipamentos, pomar, árvores e objetos do cenário feitos no Blender. Grama, terra e praça acompanham as estações.
- Corrigida a abertura do jogo com o editor do quintal. O banco saiu de cima do píer e a faixa em frente ao assento ficou livre. Agora dá para caminhar pelos píeres da fazenda e da vila. A água tem espuma e congela no inverno.
- Lotes de vegetação e plantações fora da câmera podem ser descartados pelo renderizador. O gerador antigo não sobrescreve os pacotes do Blender.
- `npm test` no emulador local passou com 59 testes unitários, 41 do Worker e 30 das Rules. Sem mudança no formato de save. Falta validar no celular físico.

### Expansão do Recanto e primeira rua de Akai Ville (13/12/2026)
- Trilhas pela fazenda e pela vila, bosque, jardim e mirante. A localização das casas e dos lotes foi mantida.
- Estalagem e barracas de feira feitas no Blender. Trio, feira e pesca conferidos pelo rótulo de interação no jogo local. Falta medir no celular.

### Akai Ville inteira no Blender (13/12/2026, `feat/etapa5`, não publicado)
- **Sete prédios novos** (floricultura, padaria, ferraria, torre do sino, moinho, estábulo e coreto), praça com fogueira, bancos e cordões de luz, mural e cantinho de fotos refeitos (`docs/RECANTO-DO-ELO.md` §28.31).
- O relógio marca a hora do jogo, o sino balança, o moinho gira e as chaminés soltam fumaça. À noite a vila toda acende.
- **Inverno:** a neve não cai mais debaixo de telhado, os pinheiros ficaram inteiros e o telhado das casas ganhou neve.
- **Corrigido:** árvore na frente da câmera escondia o personagem (agora abre uma janela) e a neblina apagava o fundo do mapa maior.
- **Corrigido:** o jogo parava de desenhar com o painel do cantinho de fotos aberto. A pessoa não subia no palco, e pose e enquadramento não mudavam.
- Sem mudança no save, nas Rules ou no Worker. Testes: 65 unitários, Worker 41/41 e Rules 30/30. **Falta:** celular de verdade.

### Skins baixadas sob demanda (13/12/2026, `feat/etapa5`, não publicado)
- Os 112 modelos de skin saíram do APK. Cada um é baixado quando a pessoa abre a prévia e fica guardado no aparelho (§28.32).
- A compra só libera com a prévia pronta. Sem internet, dá para tentar de novo e as moedas ficam intactas.

### Plantações e animais no Blender (13/12/2026, `feat/etapa5`, não publicado)
- **Plantações:** as 11 culturas refeitas, com quatro estágios que dá para reconhecer de longe (`docs/RECANTO-DO-ELO.md` §28.33).
- **Animais:** galinha, vaca e alpaca novas, cada bicho de uma cor, com passo, pasto, pulo e carinho próprios. À noite deitam e dormem (§28.34).
- **Corrigido no gerador:** textura que vazava entre peças iguais de tamanhos diferentes e pintura espremida na emenda de peças redondas.
- Sem mudança no save, nas Rules ou no Worker. Testes: 67 unitários, Worker 41/41 e Rules 30/30. **Falta:** celular de verdade.
- Este bloco está no commit `2209da2`, que saiu com a mensagem repetida do `3fa4bf9` (casas e cavaleiro).

### Skins no Blender: os 15 bichinhos (13/12/2026, `feat/etapa5`, não publicado)
- Gatinho, ursinho, coelhinho, panda, sapinho, dino, raposa, pinguim, tubarão, vaquinha, porquinho, pintinho, unicórnio, dragão e abelhinha refeitos como macacões de pelúcia, com fotos novas na loja (`docs/RECANTO-DO-ELO.md` §28.35). São 30 skins do catálogo, com os mesmos nomes, preços e ids.
- **Corrigido:** barba cheia ou comprida atravessava a borda do capuz e do elmo. Agora fica curta por dentro.
- Sem mudança no save, nas Rules ou no Worker. Testes: 67 unitários, Worker 41/41 e Rules 30/30. **Falta:** celular de verdade.

### Recanto · História e lendas no Blender (13/12/2026)

- Segundo bloco com 12 temas, 21 arquivos e 24 fotos novas da loja. Inclui roupas da realeza, trajes da Akai Ville e fantasias históricas.
- Pele exposta acompanha o tom do avatar. Ajustados o avental medieval e a casaca do pirata. O gerador antigo agora preserva as skins convertidas.
- Mesmos ids, preços e compras. Download por escolha, sem mudança nas Rules ou no Worker. Ver §28.36 de RECANTO-DO-ELO.

### Recanto · Últimos 52 temas da loja no Blender (13/12/2026)

- Concluídas as 104 opções restantes, com 75 modelos, 104 fotos, estampas, acessórios e cortes de roupa. Os 80 temas mantêm seus ids, preços, compras, rotação e combinação de peças.
- Corrigida a posição das mãos ao sentar de saia. O provador usa a peça de pernas para escolher a pose. A estampa do Esqueleto agora distingue as mangas e as pernas.
- Validado o download no navegador com save local de teste. A falha de rede não consumiu moedas. A compra do Pirata funcionou ao reconectar e nove arquivos voltaram pelo cache sem rede.
- Build e 139 testes passaram (68 unitários, 41 do Worker e 30 das Rules). Pendente validação em aparelho físico. Sem publicação. Ver §28.37 de RECANTO-DO-ELO.

### Recanto · Moradores da vila refeitos e com rotina (14/12/2026, `feat/etapa5`, não publicado)

- **Moradores refeitos no Blender:** Lina, Téo, Nami, Ivo e Cora com roupa, cabelo e acessórios próprios, no estilo das skins. As fotos deles nas janelas também mudaram.
- **Rotina de cada um:** regar, vender, assar, pescar sentada, martelar com faísca, varrer, servir chá e sentar na fogueira, por hora do jogo e igual em todo aparelho. Andam pelas estradas e contornam o que estiver no caminho.
- **Entre eles:** seis encontros com hora marcada, conversas na fogueira e pensamentos soltos, em balões.
- **Pedidos:** a conversa e o quadro dizem onde a pessoa está agora. A câmera da conversa escolhe o lado livre.
- **Corrigido:** a orelha furava o véu do hijab.
- **Corrigido:** a fumaça das chaminés da vila nunca aparecia.
- Ver §28.45 de RECANTO-DO-ELO.

### Recanto · Conversas na vila, cor nos móveis e onze skins novas (14/12/2026, `feat/etapa5`, não publicado)

- **Akai Ville:** conversar com um morador agora é conversar mesmo, com fala letra por letra, respostas para escolher e pedidos com a recompensa embaixo. Cinco histórias de cinco capítulos, e depois pedidos que se repetem. ❗ e ✓ em cima da cabeça mostram quem procurar. A amizade sobe aos quartos de coração; os corações que você já tinha ficam. Ver §28.44 de RECANTO-DO-ELO.
- **Móveis com cor:** 21 cores prontas e uma livre, por parte do móvel, de graça. Guardar o móvel volta à cor de origem. Ver §28.43.
- **Corrigido:** a cor do piso, da parede e da fachada só aparecia depois de fechar a janela. Agora cada toque já mostra na casa, e dá para voltar como estava.
- **Skins refeitas com foto de referência:** astronauta, piloto, mergulhador, super-herói, gamer, cyberpunk, robô, bruxo, mago das estrelas, galáxia e galáctico. O galáctico virou lendária (🪙 4.200) e a galáxia passou a 🪙 5.000. Ver §28.42.
- **Corrigido:** botas largas ligavam uma perna na outra ao andar.
- Verificado em 14/12/2026: `npm run check`, `npm run build`, 84 testes do jogo, 41 do Worker e 30 das Rules. Não precisa publicar Rules.

### Recanto · Pesca no estilo do Minecraft (13/12/2026, `feat/etapa5`, não publicado)

- A pesca saiu da janela: lança a boia no lago (da fazenda ou da vila), o rastro do peixe vem chegando, a boia afunda e você puxa. Seis peixes, bota velha e concha dourada, com modelos em 3D. No inverno, pesca no gelo. Ver §28.41 de RECANTO-DO-ELO.

### Recanto · Janelas com a cara de cada lugar e minigames refeitos (13/12/2026, `feat/etapa5`, não publicado)

- 19 janelas novas (pedidos, câmbio, oficina, bancada, terrenos, construções, galinheiro, celeiro, casa, quintal, feira, mural, estalagem, píer, gazebo, correio e moradores), com fotos 3D dos itens. Preços e regras iguais.
- **Pega-pega das galinhas** na fazenda toda, com 60 segundos e todas as galinhas. Antes elas ficavam presas no cercado.
- **Trio** com arrastar e peças que caem; **memória** com cartas que viram. Corrigido: toques que se perdiam porque a tela era refeita no meio do jogo, e peixes perdidos ao fechar a janela.
- Enter e Espaço apertam o botão em foco nas janelas do Recanto. Ver §28.40 de RECANTO-DO-ELO.

### Recanto · Móveis e ferramentas no Blender (13/12/2026, `feat/etapa5`, não publicado)

- Os 44 móveis da casa foram refeitos no estilo do mapa, com tecido estampado e objetos em cima. Ocupam os mesmos quadradinhos: casas já decoradas continuam iguais.
- Abajures, lareira, forno e televisão acendem à noite.
- Regador, enxada, foice, sementes e caixote da colheita também são do Blender agora. Ver §28.39 de RECANTO-DO-ELO.

### Recanto · Revisão das skins em movimento (13/12/2026, `feat/etapa5`, não publicado)

- **Corrigido** no bloco "História e lendas": estampa deformada na lateral dos quimonos, dentes do tamanco, touca do faraó, tira que ligava as botas do viking e dos piratas, rasgos escuros nas saias ao sentar e correr. O Akai voltou a ser vermelho (estava lendo como laranja).
- As skins mantêm ids, nomes e preços. Fotos da loja refeitas para as que mudaram.
- Os testes agora recusam um modelo com peça ligando as duas pernas. Ver §28.38 de RECANTO-DO-ELO.
- Verificado em 13/12/2026: `npm run check`, `npm run build`, 68 testes do jogo, 41 do Worker e 30 das Rules.

### Android · atualização obrigatória e instalador retomável (14/12/2026)

- APK 0.9.2-rc7 (47) consulta a versão mínima antes de liberar a entrada e ao voltar ao app. Uma exigência já recebida continua valendo offline, até o APK alcançar a mínima ou um manifesto válido liberar a entrada.
- O instalador retoma o download salvo, confere o SHA-256 e o pacote e abre assim que o app está visível e tem permissão. O painel do Elo oferece progresso, nova tentativa e download pelo navegador.
- O Worker pode devolver 426 em economia, social, ciclo do Elo e Recanto para APKs abaixo da mínima. A configuração continua em 0. O manifesto ainda aponta para o APK 46 publicado.
- Verificações locais: sintaxe, build web, sincronização do Capacitor, 97 unitários e 41 testes do Worker em Firestore de demonstração. Falta testar a migração sobre rc6, a permissão e a origem HTTP do APK em aparelho físico.

### Recanto · Ultra adaptativo e recuperação do WebGL (14/12/2026)

MSAA só no alvo HDR da cena, brilho em um quarto da largura e da altura, e cor e acabamento no mesmo passe. Em caso de lentidão, a resolução, a oclusão, a sombra e o MSAA diminuem antes de voltar ao Alto. Uma tentativa interrompida abre no Alto. A perda de contexto grava a fazenda e recupera o renderer com um degrau menor.

Edge headless com a Radeon integrada do PC. Média em ms de 120 quadros com câmera fixa, com o renderizador sincronizado ao fim de cada desenho.

| Resolução e luz | Direto | Sem MSAA | Sem oclusão | Sem brilho | Sombra 2048 | Ultra completo |
|---|---:|---:|---:|---:|---:|---:|
| 720p dia (antes → depois) | 5,1 → 5,4 | 6,1 → 6,2 | 5,8 → 5,7 | 5,4 → 5,5 | 5,7 → 5,9 | 5,6 → 5,1 |
| 720p noite | 5,8 → 5,2 | 6,1 → 6,4 | 6,5 → 5,5 | 5,4 → 5,5 | 5,9 → 5,8 | 5,8 → 5,1 |
| 1080p dia | 5,2 → 5,1 | 4,8 → 5,1 | 6,5 → 7,4 | 6,5 → 6,0 | 6,6 → 6,7 | 6,8 → 6,5 |
| 1080p noite | 5,3 → 5,4 | 5,2 → 5,2 | 6,7 → 7,3 | 6,3 → 6,3 | 6,9 → 6,5 | 6,7 → 6,5 |

O teste de desenho não reproduziu o travamento durante uma partida. Sintaxe, build, 103 unitários, dez trocas de qualidade no Edge e perda/restauração via WEBGL_lose_context passaram. Ainda faltam a comparação visual lado a lado e a sessão jogada em aparelho.

### Recanto ao vivo · presença do par (14/12/2026)

A entrada usa um bilhete de 60 segundos válido para as duas pessoas do Elo. O Durable Object mantém a conexão com hibernação, identifica o remetente e substitui a sessão antiga se a mesma conta abrir em outro aparelho. O par aparece na mesma fazenda, interior ou vila, com movimento interpolado, roupa e nome. O painel mostra onde o par está e permite ir até ele ou convidá-lo. O Sandbox tem um parceiro simulado. RECANTO_LIVE começa em off. Build, 106 unitários e 45 testes do Worker passaram, incluindo conexão, desconexão e troca de sessão num Durable Object em SQLite no Miniflare. Falta uma sessão entre duas contas e dois aparelhos.

### Recanto ao vivo · fazenda compartilhada (14/12/2026)

Só o aparelho do dono grava a fazenda. A visita recebe um retrato completo e depois diferenças em lote. Pode arar, plantar, regar com carinho, adubar, colher, alimentar e acariciar os bichos, recolher produtos, usar as máquinas, vender na caixa e comer. A colheita vai para a cesta da fazenda aberta. Energia e regador são pessoais. Enquanto jogam juntos, a recarga de energia fica 25% mais rápida.

Os comandos são conferidos contra o estado do dono e só baixam os insumos da visita quando confirmados. Testes locais com dois clientes verificam que colher o mesmo quadrado duas vezes credita a colheita uma vez. Sintaxe, build, 113 testes unitários e o teste do Durable Object passaram. Compras, construção e decoração pela visita, e uma sessão longa em dois aparelhos, continuam pendentes.

### Recanto ao vivo · gestos, pesca e foto em dupla (14/12/2026)

O banco do lago tem dois lugares. O painel do par oferece andar de mãos dadas, dançar e abraçar, com convite e confirmação. As curvas originais do abraço foram geradas no Blender 4.5 para os dois papéis e aplicadas nos dois modelos. Vara, linha, boia e peixe do par aparecem no lago. Quem pesca lado a lado tem um aumento moderado no peso dos peixes raros e mantém seu próprio teto diário de moedas. Os animais seguem a posição enviada pelo dono, e o estúdio abre espaço para os dois quando estão na cabine.

Sintaxe, build web e 116 testes unitários passaram. A experiência completa ainda depende de validação em dois aparelhos, incluindo captura de foto, gesto e desempenho.

### Recanto ao vivo · compras, construções e decoração da visita (14/12/2026)

A visita pode comprar insumos, animais, máquinas, ferramentas e melhorias, construir e decorar o quintal e os interiores. O aparelho do dono aplica os preços, o estoque, as regras de posição e as colisões, e sincroniza o resultado com a visita. A alteração do modelo da casa exige guardar os móveis primeiro. O ciclo de descarte da vila foi corrigido após o teste em dois perfis do Edge identificar uma falha na travessia do portal.
### Publicação faseada 0.9.2-rc7 (14/12/2026)

- APK 47 publicado como pré-lançamento opcional em https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc7, SHA-256 2EDF280BB176115548CA6ADBA725675F474574F5191AE898E8A93B50A17DC684, 26.866.401 bytes. android-version.json aponta para ele com mínima 46.
- Worker publicado como 84be18de-f6fc-4f32-b9aa-609f1a2db8cc, com MIN_ANDROID_VERSION=0 e RECANTO_LIVE=off. A web foi publicada a partir de db31980 pelo workflow 49305755085.
- O teste externo confirmou colheita sincronizada e seis pulos vistos no celular, usando uma fazenda e perfis de teste no Miniflare. Ainda falta confirmar a rc8 nos dois aparelhos; depois, a mínima pode subir para 48 e o ao vivo pode ser habilitado somente para o Elo do casal para o piloto de 15 minutos.

### Android · libera a abertura após falha na checagem do manifesto (14/12/2026)

- A checagem de atualização agora trata também a falha de criação do AbortController e rejeições inesperadas. Se não houver bloqueio obrigatório confirmado, a espera que libera o início do app é encerrada; a versão mínima obrigatória continua respeitada quando confirmada.
- Correção preparada na rc8 (versionCode 48), compilada e assinada com o certificado já usado nas versões anteriores. Ainda sem teste em aparelho; a rc7 ficou presa na tela “Preparando seu Elo” em um dispositivo.
### Publicação da rc8 de correção (14/12/2026)

- APK 0.9.2-rc8 (48) publicado como pré-lançamento opcional: https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc8. SHA-256 3FB0732B1F76AE593400A071E4C784EF5237B10AEECFB36848C22BA247479836, 26.866.157 bytes, certificado igual ao das versões anteriores.
- O manifesto oferece a rc8 com mínima 46. O Worker continua com MIN_ANDROID_VERSION=0 e RECANTO_LIVE=off.
- Build Android e npm run check passaram. A correção ainda precisa ser confirmada no aparelho que ficou preso na tela Preparando seu Elo; instalar rc8 por cima da rc7. Após ambos os aparelhos estarem na rc8, subir a mínima a 48 e habilitar o piloto por ID de casal para a sessão real de 15 minutos.

### Android · limite real para a consulta do manifesto (14/12/2026)

- A busca do manifesto agora corre com um prazo independente de 3,5 s; o aborto da rede é complementar. Uma resposta que nunca termina deixa de prender a entrada do app. Exigências mínimas já armazenadas continuam sendo avaliadas.
- rc9 (versionCode 49) compilada e assinada com o mesmo certificado. Build Android e npm run check passaram; falta confirmação física. A rc8 ainda deixou o LG K41s preso em “Preparando seu Elo”.
### Publicação da rc9 (14/12/2026)

- APK 0.9.2-rc9 (49) publicado como pré-lançamento opcional: https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc9. SHA-256 5315BF0E3F951241489B79DB8A3EE028822A9D3BC02A3C8429A14F6BED441F64, 26.866.197 bytes, certificado igual ao das versões anteriores.
- O manifesto oferece a rc9 com mínima 46. O Worker mantém MIN_ANDROID_VERSION=0 e RECANTO_LIVE=off.
- Build Android e npm run check passaram. Ainda falta confirmar a abertura no LG K41s; no Infinix Smart 6, o instalador mostra “Não é possível instalar o app no seu dispositivo”.

### Android · o APK volta a abrir (rc10, 14/12/2026)

- **Causa:** `updater.addListener(...)?.catch(...)` em `src/android/update-gate.js`. A ponte nativa do Capacitor devolve `{ remove }` em `addListener`, sem Promise, então o módulo quebrava com `TypeError` antes do login e o app parava em "Preparando seu Elo". Vale para a rc7, a rc8 e a rc9; o prazo do manifesto não tinha relação.
- **Correção:** os dois `.catch` saíram, e um erro ao iniciar a verificação do APK agora libera a entrada em vez de derrubar o app. Uma atualização obrigatória já confirmada continua bloqueando.
- **Conferência nova:** `npm run android:check` abre o APK pronto no Edge/Chrome com a ponte do Capacitor, em quatro situações (sem internet, servidor sem resposta, atualização opcional e obrigatória). A rc9 falha nas quatro; a rc10 passa. `npm run android:release` gera, assina e confere num comando só.
- `docs/RELEASE.md` reescrito com o passo a passo de gerar, testar, publicar e investigar.
- Verificado: sintaxe, build, 119 testes de unidade, assinatura igual à das versões anteriores e a conferência acima. Falta abrir a rc10 nos celulares.
- **Publicado em 14/12/2026:** https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc10 (50), SHA-256 42C31824D74A4DBBB3994E1A8D2F380A7CE6D90BED699F83EC875305B9875897, 26.866.181 bytes, mínima 46. Worker `fb8feaa7-97dd-40ab-999c-d84083fc671a` com o ao vivo ligado só para o Elo 7501 e `MIN_ANDROID_VERSION=0`.

### RC11 local · preparação para validar o ao vivo (14/12/2026)

- O portal acompanha a criação da fazenda do par durante a sessão. Ausência confirmada, erro de permissão e falha de leitura passam a ter estados distintos; quando falha, a pessoa pode tentar de novo. A travessia atualiza a leitura antes de abrir a visita.
- Ao usar Alt+Tab, o par continua visível congelado no último ponto recebido; o status segue “Fora da tela” e as ações continuam bloqueadas enquanto a janela estiver inativa.
- Convites recebidos deixam de abrir o cartão flutuante sozinhos. O botão compacto mantém o status “Convite recebido” e abre os controles quando tocado.
- RC11 (51) gerada localmente pelo `npm run android:release`. A conferência do APK passou nos quatro cenários de abertura; SHA-256 `957283527055D9168888D2E1CAE16A7D33D3106312B7427C17689B0C7B57D54B`, 26.867.085 bytes. Certificado SHA-256 `13D2FB5E37FCE7D69604771E97281ED5A92B7C33E51012152E9D3BCC6ED06FC2`, igual ao da RC10.
- Ainda falta o teste físico do usuário nos dois sentidos do portal, com Alt+Tab, convite sem abrir o cartão e uma sessão ao vivo. A RC11 não foi publicada; Worker, manifesto e chave do piloto permanecem sem alteração.

### RC12 local · portal, painel e foco do Chrome (14/12/2026)

- O portal diferencia quando o par já está no Recanto ao vivo, mas o documento da fazenda ainda não chegou ao Firestore; o convite ao vivo continua independente desse salvamento.
- Cartão flutuante compacto em duas colunas, com botões curtos; convite recebido continua sem abrir o cartão sozinho.
- Alt+Tab e troca de janela enviam presença inativa também pelos eventos `blur`/`focus` e `document.hasFocus()`. Do outro lado, o personagem fica congelado no último ponto enquanto o par está fora da tela.
- RC12 (52) gerada localmente por `npm run android:release`; a conferência automática passou nos quatro cenários. SHA-256 `9BA85C36254DDD796FD2415C94749563098A0B3AC0B14F53DA937B3A9E10089E`, 26.867.381 bytes. Certificado confirmado pelo `apksigner`: SHA-256 `13D2FB5E37FCE7D69604771E97281ED5A92B7C33E51012152E9D3BCC6ED06FC2`, igual ao manifesto. Falta testar a RC12 nos celulares. Não publicada; Worker, manifesto e liberação global continuam sem alteração.

### RC13 local · bolha do par e emotes (14/12/2026)

- A foto do par vira uma bolha arrastável com mouse ou toque. A posição é mantida ao trocar de cenário. Um ponto rosa sinaliza convites recebidos.
- O menu mostra Convidar e Entrar quando vocês estão em locais diferentes. Quando estão juntos, mostra mãos dadas, dança e abraço, disponíveis ao se aproximar.
- Os emotes de acenar, dizer sim, dizer não e dançar solo tocam no próprio boneco e são enviados ao par pelo canal de animações existente.
- Confirmados em testes locais o convite, a aceitação e o encerramento dos três gestos entre dois clientes, além do envio dos quatro emotes pelo Worker local.
- O teste no Edge confirmou arraste com mouse e toque simulado, abertura e ações do painel, poses de abraço e mãos dadas e os quatro emotes nos modelos 3D do jogo.
- APK `0.9.2-rc13` (53) gerado por `npm run android:release`. Conferência de abertura passou nos quatro cenários e o certificado conferiu com o manifesto pelo `apksigner`. SHA-256 `047ABD343708D6D28E286745CFFF082B81246C0E1798F111D6CB4C02B80952FA`, 26.868.813 bytes. Aguardando validação em celular e PC no piloto.

### RC14 local · resposta aos gestos a dois (14/12/2026)

- No piloto, o convite de abraço ficou aguardando resposta no PC. A RC13 enviava a aceitação e o encerramento sem identificar a mensagem como gesto, e o Worker ignorava os dois. Os três passos agora usam o mesmo formato validado.
- O teste entre dois clientes passa as mensagens recebidas diretamente ao validador do protocolo, sem completar os campos que faltam.
- No piloto com PC corrigido e telefone na RC13, o celular enviou os convites e o PC aceitou. O abraço iniciou, o Codex acompanhou o par pela trilha e o PC confirmou a aceitação e o encerramento da dança. Falta confirmar visualmente a dança e os quatro emotes no celular e repetir a aceitação com a RC14 no telefone.
- APK `0.9.2-rc14` (54) passou nas quatro verificações de abertura e conservou o certificado do manifesto. SHA-256 `DCFBD5AF02C4BBBAD680D89D4112F174F64240118C734F8428FEE6DF5BEC8D52`, 26.868.801 bytes.

### RC15 local · abraço, mãos dadas e menu do par (14/12/2026)

- Abraço com aproximação dos corpos, cabeças desencontradas, cotovelos dobrados e mãos mirando as costas. A animação segura a pose antes de soltar e dar espaço. Referência visual em [ManandWomanHugging.jpg](https://commons.wikimedia.org/wiki/File:ManandWomanHugging.jpg).
- Ao andar de mãos dadas, quem acompanha usa a posição já desenhada de quem guia e ocupa uma posição lateral. A pose mantém as mãos no mesmo alvo durante a caminhada. Os controles de movimento de quem acompanha não cancelam mais o gesto.
- A bolha mantém o arraste. O menu aberto segue os controles claros do Recanto, com três gestos em uma linha, status só quando necessário e emotes recolhidos.
- Passaram 13 testes do Recanto ao vivo. No Edge, o menu respondeu a mouse e toque simulado. Nos modelos 3D, as mãos chegaram ao mesmo ponto na caminhada e os punhos ficaram a menos de 0,05 unidade dos alvos nas costas durante o contato do abraço. Falta repetir o piloto no PC e celular.
- APK `0.9.2-rc15` (55) passou nas quatro verificações de abertura. Certificado igual ao do manifesto. SHA-256 `6D327ECF97A3C0CE745DFDEF6A9EF4EA5BCE3169A454C60C467CB02D0FA4BBEA`, 26.869.733 bytes.

### RC16 local · menu do par sem emotes (14/12/2026)

- O menu da bolha fica com Convidar e Entrar, ou com Mãos dadas, Dançar e Abraçar quando o par está junto. Os emotes solo ficam para uma etapa posterior.
- A aba local do notebook em `http://localhost:5173/` abriu o Recanto com a bolha de 44 × 44 px, os atalhos da visita e sem menu de emotes. Passaram 13 testes do ao vivo.
- O APK `0.9.2-rc16` (56) passou nas quatro verificações de abertura e usa o certificado do manifesto. Arquivo `app-android-release-0.9.2-rc16.apk`, SHA-256 `12DF22EAAC9BC14466602C1F1D3C11C095130AD8C4C93C664A0B5057DB48B151`, 26.869.141 bytes.
- Próxima etapa do piloto: abrir a RC16 no celular e repetir o abraço e a caminhada com curvas usando a web local atualizada. Ao concluir, publicar a web e o APK com o piloto ativo e então liberar o ao vivo globalmente.

### RC15 · versão para distribuição (14/12/2026)

- A RC16 ficou como compilação local. A RC15 (55) de distribuição mantém a bolha arrastável, os convites e a entrada na fazenda do par. Todos os emotes foram adiados, incluindo abraço, dança e mãos dadas. O Worker ignora esses gestos enviados por versões antigas e mantém as ações normais da fazenda.
- O usuário confirmou a nova bolha na web do notebook e autorizou a distribuição da RC15. A atualização continua opcional para quem já usa o APK.
- O primeiro APK com o código 55 ainda tinha gestos a dois. A Release voltou para rascunho antes de alterar o manifesto público, para substituir o arquivo pelo APK sem gestos.
- A RC15 sem emotes passou nos quatro cenários de abertura, em 122 testes unitários e em quatro testes do Worker, que cobrem também o bloqueio de gestos e a entrega de convites. APK final: SHA-256 `722A648719A2B2D93407FF74E923DB7C665B173D35E8FD98497D5881B4D0C342`, 26.868.329 bytes.
- APK final disponível na [Release RC15](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc15). O arquivo foi baixado e o SHA-256 conferiu. A revisão automática bloqueou a atualização do manifesto e a liberação global até abrir esse APK em aparelho físico. O manifesto público segue oferecendo a RC10 e o Worker segue no piloto 7501.
- O usuário confirmou que instalou a RC15 final num celular, abriu o Recanto e viu a bolha sem emotes solo ou em conjunto. Autorizou a distribuição pública e a liberação do Recanto ao vivo. O manifesto passa a oferecer a RC15 opcionalmente, com versão mínima 46.
- Publicação concluída em 14/12/2026. Web no GitHub Pages pelo [deploy da RC15](https://github.com/Teasyzi/Elo-app/actions/runs/49379885660), a partir de `a760e29`. Worker `63d2aba6-7fcf-425f-b585-f00e512be437` com `RECANTO_LIVE="on"` e `MIN_ANDROID_VERSION=0`. Para restringir o ao vivo novamente ao piloto, republicar o Worker com `RECANTO_LIVE="7501"`.

### Auditoria do app · avatar, piscadas, cache e Chama (28/12/2026, na web e na RC17)

- **O criador de avatar quebrava sempre** desde `cbd2780` (10/12), com "Não foi possível carregar o criador". A API da DiceBear não tinha problema: as 100 opções do criador respondem. O erro era no app, que passava cada campo sem o nome. As opções, abas e cores agora ficam em `src/profile/avatar-options.js`, com teste.
- **Salvar só o nome ou a foto apagava o personagem.** Com o criador quebrado, o perfil gravava as opções vazias por cima de cabelo, roupa e cores. O personagem só vai para a conta quando a pessoa mexe nele. Quem salvou o perfil nesse período precisa refazer o avatar: as opções antigas não ficaram guardadas.
- **Criar aleatório** usa tons de pele e de cabelo que existem. Antes sorteava a pele entre as cores de roupa, e saía personagem azul ou verde.
- **Abas sem piscar.** `updateUI` recriava a aba inteira a cada mudança do Elo (2.532 elementos na Loja, e os dois avatares do Início). Agora `src/ui/patch-dom.js` mexe só no que mudou. Em 210 trocas de estado nas cinco abas, o resultado foi igual ao de redesenhar tudo. A busca da Loja não perde o que está sendo digitado.
- **Web sem baixar tudo de novo.** O Service Worker pedia o JavaScript e o CSS à rede a cada abertura, cerca de 1,8 MB antes da compressão. Os arquivos de `assets/` têm hash no nome e agora saem do cache. Respostas de erro não ficam mais guardadas.
- **Chama:** `getStreakData` devolvia a data no lugar do mapa de quem já fez check-in. O aviso "Você já fez seu check-in de hoje" nunca aparecia, e o check-in do par sumia da tela até o servidor responder.
- **Servidor de desenvolvimento:** `scripts/skin-assets.mjs` acha as skins a partir da pasta do projeto, e não da pasta de onde o Vite foi chamado.
- Conferido: unitários 133/133, Worker 45/45, Rules 30/30, `npm run check` e `npm run build`. No navegador, com perfil fictício e sem login, abriram as seis abas e 23 janelas do app. Falta conferir com uma conta de verdade e no APK.

### Novo criador de personagem (28/12/2026, na web e na RC17)

- **Tela cheia, no desenho aprovado pelo usuário.** O avatar fica num palco com a cor da roupa, e cada opção aparece no próprio personagem. Tem cores à mostra, cor livre, desfazer, sortear, "Ver com seu par" e a pergunta antes de sair sem salvar. O botão voltar do Android e do navegador fecha o criador, não o app. Arquivos: `src/profile/avatar-creator.js` e `src/styles/criador.css`. Saiu o editor de listas, com o CSS dele.
- **O avatar é desenhado no app** (`src/profile/avatar-draw.js`), com `@dicebear/core` 10.7.2 e `@dicebear/styles` 10.6.0, 69 KB compactados num arquivo próprio. Funciona sem internet e não manda mais o ID da conta à DiceBear. Em 15 casos comparados com a API o desenho saiu igual. A versão 11 muda o desenho: não atualizar sem conferir.
- **Opções que faltavam:** cabelo volumoso, careca, sorriso leve e a cor de chapéus, gorros, hijab e turbante. Com isso o criador usa todas as peças do Avataaars; um teste compara as duas listas.
- O personagem é salvo só pelo criador, no mesmo formato de antes: quem não atualizou o app vê o avatar igual. O Perfil salva só nome e foto.
- **Trocar de Elo perdia o avatar.** O Worker descartava as escolhas do personagem em `elo.switch`, e a pessoa entrava no Elo novo com um sorteado. Corrigido em `cloudflare-worker/src/elo.js`, com teste. Publicado no Worker em 28/12.
- **Segurança:** o avatar antigo colocava a cor salva direto no SVG, sem conferir. Como o personagem de um Elo amigo vem de outra conta, dava para enviar código no lugar da cor. Agora só passa cor de verdade.
- Careca no app começa careca no Recanto.
- Conferido: unitários 138/138, Worker 45/45, Rules 30/30, `npm run check` e `npm run build`. No navegador, com perfil fictício e o banco local de testes (com as Rules do projeto): salvar, sair sem salvar, sem internet, voltar, sortear, celular pequeno, deitado, computador e tema claro. Falta conferir com uma conta de verdade e no APK.

### Criador: 38 peças novas e cabelo de duas cores (28/12/2026, na web e na RC17)

- **Peças desenhadas para o Elo, aprovadas pelo usuário** (`src/profile/avatar-pieces.js`): 8 cabelos, 5 barbas, 4 óculos, 6 estampas (com meio coração para cada um do casal) e três partes novas, Brincos (4), Detalhes (6) e Enfeites (5). O cabelo ganhou seis combinações de duas cores. O sorteio também usa tudo isso, com moderação.
- **Nenhum avatar salvo muda.** Quem não usa peça nova é desenhado pelo estilo original, porque peças a mais mudariam o sorteio de quem salvou poucas opções. O estilo completo só é montado quando alguém usa uma peça do Elo.
- **Quem não atualizou vê a peça mais parecida.** No campo de sempre vai a substituta do Avataaars (`ELO_PIECES`, em `avatar-options.js`), e a peça nova vai ao lado, em `eloTop`, `eloFacialHair`, `eloAccessories`, `eloGraphic`, `eloEarring`, `eloDetail`, `eloExtra`, `eloExtraColor` e `eloHair` (duas cores). Se a versão antiga trocar a peça, vale a troca.
- **A API recusa o desenho inteiro se uma chave terminada em `Color` não tiver uma cor simples**, mesmo numa chave que ela não conhece. As versões antigas ficariam com o avatar quebrado. Por isso as duas cores vão em `eloHair`, e `hairColor` guarda só a da raiz. Testado na API com as 38 peças, as duas cores e 10 sorteios: 60 de 60 saíram como o esperado.
- Diferente do desenho aprovado: o brinco fica na frente do cabelo (atrás, sumia em 18 dos 42 cabelos) e o elástico do rabo de cavalo e da maria-chiquinha ganhou um brilho.
- No Recanto, as peças viram as mais parecidas do jogo (`src/recanto/appearance.js`). O jogo ainda não tem boné, brinco nem enfeite de cabeça do avatar.
- Conferido: unitários 145/145, Worker 45/45, Rules 30/30, `npm run check` e `npm run build`. No navegador, com perfil fictício e o banco local: escolher, salvar, reabrir, ver com o par, 60 sorteios e celular pequeno. Falta conferir com uma conta de verdade, no APK e com o boneco 3D montado a partir das peças novas.

### Web e Worker publicados (28/12/2026)

- Autorizado pelo usuário. A `main` avançou de `a760e29` para `4310e56`, sem reescrever histórico, e o [deploy do GitHub Pages](https://github.com/Teasyzi/Elo-app/actions/runs/52334181962) terminou sem erros. Cache do Service Worker: `elo-v37-0-rc1-fcde1813`.
- Worker `35734560-4ae1-4aa3-9c44-cfd36e04b7e9`, com `RECANTO_LIVE="on"` e `MIN_ANDROID_VERSION=0`, como antes. As rotas respondem 401 sem login (`/media` 405 no POST).
- As Rules não mudaram. O `android-version.json` continua na RC15 (55), mínimo 46: **o APK no ar ainda tem o criador antigo, e salvar só o nome por ele apaga o personagem.**
- Antes: unitários 145/145, Worker 45/45, Rules 30/30, `npm run check` e `npm run build`. Depois, no site no ar: num Edge com perfil novo, o Service Worker instalou e a tela de login abriu também sem internet; o criador abriu com um perfil fictício, com as 11 partes e os 43 cabelos (contando Careca). Falta conferir com uma conta de verdade.
- Para voltar: `git push --force origin a760e29:main` e, em `cloudflare-worker`, `npx wrangler rollback 63d2aba6-7fcf-425f-b585-f00e512be437`.

### Auditoria do app · segurança, dados e peso (28/12/2026, na web, no Worker e na RC17)

- **Uma conta podia rodar código no app do par.** Reações, fotos do perfil e o campo `id` de mensagens, momentos e cápsulas iam para a tela sem limpeza. No banco local, uma cápsula preparada rodava só de abrir a Início. Agora:
  - o id é sempre o do documento, nunca um campo que outra pessoa escreveu, e reação só vale se for um emoji (`src/core/live-list.js`). **Lista nova do Firestore usa `docsWithId`**, não `{ id: d.id, ...d.data() }`;
  - os botões (`data-click`) só chamam funções do próprio app, nunca as do navegador, como `eval`. Uma função criada com `.bind()` é recusada: usar `() => …`.
- **Mensagem apagada some na hora para os dois**, também da busca, das mídias e do histórico já aberto. Antes ficava na tela até reabrir o app, inclusive para quem apagou várias de uma vez. Momentos também.
- **Encerrar o Elo apaga também** o texto das cápsulas, o cartão e o mural que os amigos veem. Antes ficavam no banco, apesar do "Encerrar e apagar tudo". Vale para quem encerrar a partir da versão `6aa12804` do Worker.
- **Sair e entrar na conta sem recarregar** parava as novidades das conversas com amigos, e o mural da conta anterior continuava na memória. O mesmo ao trocar de Elo.
- **Leituras à toa:** no Android, com o APK instalado, o app aberto pelo navegador relia os registros de notificação a cada 15 s. São duas leituras por abertura agora.
- **Pergunta do dia com apóstrofo** não salvava a resposta.
- **Abertura mais leve:** o CSS foi de 650 para 468 KB, e saiu um arquivo de ícones de 147 KB que nada usava. O build guarda só os ícones citados em `src/`, `shared/` e `index.html` (229 de 1.530 em cada estilo); no servidor de desenvolvimento ficam todos. O site ganhou o ícone da aba, que dava 404.
- Conferido: unitários 154/154, Worker 45/45, Rules 30/30, `npm run check` e `npm run build`. No navegador, com casal fictício e o banco local, um roteiro abriu as abas, os botões e as janelas duas vezes (nos cartões repetidos da Loja, uma amostra): com valores maldosos, nada rodou; com dados normais, nenhum erro novo. O Recanto não entrou no roteiro. Falta conferir com uma conta de verdade e no APK.

### Web e Worker publicados com a auditoria (28/12/2026)

- Autorizado pelo usuário. A `main` avançou de `4310e56` para `dcbbbfd`, sem reescrever histórico, e o [deploy do GitHub Pages](https://github.com/Teasyzi/Elo-app/actions/runs/52341229882) terminou sem erros. Cache do Service Worker: `elo-v37-0-rc1-8dd2de75`.
- Worker `6aa12804-1746-4028-b156-078661fa9320`, com `RECANTO_LIVE="on"` e `MIN_ANDROID_VERSION=0`, como antes. Sem login, as rotas recusam o acesso: 401 nas principais, 405 em `/media` por POST, 426 em `/recanto/live` e 500 "Token de ação inválido" em `/notification-action`.
- As Rules e o `android-version.json` não mudaram. **O APK no ar (RC15) ainda tem as falhas desta auditoria e o criador antigo.**
- Conferido no site no ar: os arquivos são iguais aos do build testado, e a tela de login abriu em três perfis novos do Edge e também sem internet, sem erros. Falta conferir com uma conta de verdade.
- Visto na conferência, e já existia: na primeira visita, uns 3 s depois de o login aparecer, a página recarrega sozinha, porque o Service Worker assume o controle (`controllerchange`, em `index.html`).
- Para voltar: `git push --force origin 4310e56:main` e, em `cloudflare-worker`, `npx wrangler rollback 35734560-4ae1-4aa3-9c44-cfd36e04b7e9`.

### RC17 · criador de avatar e auditoria no APK (28/12/2026)

- Primeiro APK com o criador novo, o personagem que não se apaga ao salvar o nome e as correções da auditoria. O número 56 (RC16) já foi usado numa compilação local de 14/12.
- APK `0.9.2-rc17` (57) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `5ECAD4CFB85E96E23988F5387032C7E1305057589363B953A2D8E84EEDBCA770`, 26.764.768 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc17.apk` (notebook).
- O usuário abriu a RC17 no celular e autorizou a publicação. O arquivo da [Release RC17](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc17) foi baixado e o SHA-256 conferiu.
- **Publicada em 28/12/2026.** A `main` foi de `dcbbbfd` para `18e7519`, e o `android-version.json` oferece a RC17 (57) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52346792322). A atualização é opcional, com versão mínima 46: **quem não atualizar continua com o criador antigo e as falhas da auditoria.**
- Para voltar: restaurar o `android-version.json` de `dcbbbfd` (RC15) na `main`. Quem já instalou a RC17 fica nela, porque o Android não instala uma versão menor por cima.

### Auditoria do Recanto (28/12/2026)

**Publicada na web, no Worker e no APK (RC18) em 28/12/2026** (ver abaixo). A resposta do câmbio passou a trazer `updatedAt`.

- **Dois aparelhos com a mesma conta não apagam mais o progresso um do outro.** Antes valia a última gravação. Agora o aparelho confere se a conta tem uma versão que ele não conhece: se tiver, não grava por cima e abre a tela "Duas fazendas" para a pessoa escolher. Quem volta ao jogo depois de um tempo parado recebe a fazenda mais nova. Vale também para duas abas e para celular com o relógio atrasado (`src/recanto/farm-sync.js`).
- **Menos gravações:** sem mudança na fazenda, nada é enviado à conta.
- **Cenário repetido fora da tela não é mais desenhado** (árvores, flores, cercas, plantações; `src/recanto/instance-cull.js`). Triângulos por quadro numa fazenda desenvolvida: Baixo de 274–321 mil para 105–128 mil; Médio de 292–343 mil para 121–174 mil; Alto de 548–628 mil para 240–274 mil. A imagem foi comparada ponto a ponto com e sem o corte, parada, andando e girando a câmera, no Baixo e no Alto (parada, também no Médio): igual, com no máximo 1 ponto de diferença por quadro em 195 quadros em movimento. No notebook o tempo por quadro quase não mudou. O ganho esperado é no celular e **não foi medido**.
- **Jogando na fazenda do par, a visita agora vê** energia, moedas, sementes e o botão de decorar. Ela já podia plantar, comprar e decorar, mas não tinha por onde escolher a semente.
- **Bolinha do par** não cobre mais o "Meu quintal", o "Decorar" nem o contador de quadros.
- **Faixa da visita** dizia "Só para olhar", mas a visita pode regar, fazer carinho e deixar presente. O texto mudou; em tela estreita, com o par na fazenda, fica só "Jogando com…".
- **Tempo que falta para colher** não mostra mais "0 min", e as horas saem como "2 h 30" no lugar de "2.5 h".
- Conferido com dois navegadores, duas contas fictícias, o código de verdade do servidor e o banco local: campo, bichos, máquinas, pesca, venda, loja, pedidos, casa, guarda-roupa, quintal, vila (moradores, feira, mural, Trio, Memória, fotos), portal e visita com e sem o dono presente. Nenhum erro no console. Unitários 169/169, Worker 45/45, Rules 30/30, `npm run check` e `npm run build`.
- Abrir e fechar o jogo quatro vezes não deixa nada na placa de vídeo, e a memória do navegador não cresce.
- **Não conferido:** celular de verdade, contas reais e a qualidade Ultra.

### Web e Worker publicados com a auditoria do Recanto (28/12/2026)

- Autorizado pelo usuário. Primeiro o Worker, depois a web: a versão antiga do app ignora o `updatedAt` do câmbio.
- Worker `e9822196-d20e-4cad-967e-65b0936c8b5f`, com `RECANTO_LIVE="on"` e `MIN_ANDROID_VERSION=0`, como antes. Sem login: 401 em `/push`, `/economy`, `/social`, `/elo` e `/recanto`, 405 em `/media` por POST e 426 em `/recanto/live`.
- A `main` avançou de `18e7519` para `bed5b50`, sem reescrever histórico, e o [deploy do GitHub Pages](https://github.com/Teasyzi/Elo-app/actions/runs/52353701626) terminou sem erros. Cache do Service Worker: `elo-v37-0-rc1-d118ef60`.
- Testes no commit publicado: unitários 169/169, Worker 45/45, Rules 30/30, `npm run check` e `npm run build`. No ar, `index.html` e os 10 arquivos de código e estilo são iguais aos do build testado, e a tela de login abriu num perfil novo do Edge sem erros.
- As Rules e o `android-version.json` não mudaram. **O APK no ar (RC17) não tem estas correções:** se a mesma conta jogar nele e na web, o APK ainda pode gravar por cima da fazenda mais nova.
- Falta conferir com uma conta de verdade.
- Para voltar: `git push --force origin 18e7519:main` e, em `cloudflare-worker`, `npx wrangler rollback 6aa12804-1746-4028-b156-078661fa9320`.

### RC18 · correções do Recanto no APK (28/12/2026)

- Primeiro APK com a auditoria do Recanto: dois aparelhos sem perder progresso, cenário fora da tela sem desenhar e a visita com sementes, energia e moedas. O código do app é o mesmo da web no ar (`bed5b50`).
- APK `0.9.2-rc18` (58) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `233C62AA0EDD3B84202CD790371CA3682FA10E2E0D27D88C715E3675598B3A2C`, 26.766.148 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc18.apk` (notebook).
- O usuário abriu a RC18 no celular e autorizou a publicação. O arquivo da [Release RC18](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc18) foi baixado e o SHA-256 conferiu.
- **Publicada em 28/12/2026.** A `main` foi de `bed5b50` para `2309c61`, e o `android-version.json` oferece a RC18 (58) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52355143903). A atualização é opcional, com versão mínima 46: **quem continuar na RC17 ainda pode gravar por cima da fazenda mais nova.**
- Falta saber do celular: fluidez na fazenda e na vila, e a troca entre dois aparelhos com uma conta de verdade.
- Para voltar: restaurar o `android-version.json` de `bed5b50` (RC17) na `main`. Quem já instalou a RC18 fica nela, porque o Android não instala uma versão menor por cima.

### Recanto mais leve na vila e na abertura (28/12/2026, publicado na web)

Melhorias 2, 3 e 4 da lista aprovada pelo usuário, na `feat/etapa5`. Não mexem no Worker nem nas Rules.

- **Moradores mais leves de longe:** a mais de 10 m da câmera, cada morador usa menos da metade dos triângulos (Lina, de 23 mil para 10 mil). De perto e na conversa volta o modelo inteiro. Comparados lado a lado na distância da troca, não dá para ver diferença. Triângulos por quadro na vila, antes e depois: Baixo de 123–230 mil para 97–146 mil; Médio de 139–333 mil para 112–179 mil; Alto de 240–525 mil para 203–324 mil. Os números mudam um pouco com a hora, porque os moradores andam.
- **Móveis só ao entrar em casa:** a primeira abertura baixa 4,4 MB em vez de 6,2 MB. Na primeira entrada, o botão mostra "Abrindo a casa…" e a pessoa entra quando os móveis chegam, ou depois de 6 s. Sem internet, ela entra, vê o aviso e o jogo tenta de novo na próxima vez. Sem os móveis carregados não dá para decorar, porque o jogo não saberia o tamanho deles.
- **Jogando com o par,** os móveis carregam assim que ele chega, porque é o aparelho do dono que confere a decoração. Testado com dois navegadores: o par decorou a casa sem o dono entrar nela.
- **Chegada na vila:** a pessoa aparece mais à frente, e o portão não a esconde. Na volta, "Voltar para a fazenda" já aparece antes do portão.
- **Contador de quadros** escondido por padrão. Liga em Configurações, "Mostrar os quadros por segundo".
- Conferido no navegador, sem erros no console. **Não conferido:** celular de verdade.

### Caixa de venda: escolher o que vender (28/12/2026, publicado na web)

Melhoria 1 da lista, com o desenho aprovado pelo usuário (`../desenhos/caixa-de-venda.html`). Na `feat/etapa5`.

- Perto da caixa, o botão agora abre uma janela com as colheitas e os produtos. Tocar no item põe tudo na caixa ou tira. O − e o + acertam a quantidade, e segurar vai mais rápido.
- Um botão vende só o escolhido e mostra o total. "Vender tudo" continua lá e não mexe em sementes nem em ração.
- A janela avisa quando vale guardar: o que falta entregar no mural da vila e o que a feira paga melhor no dia.
- Na fazenda do par é a mesma janela, e as moedas ficam na fazenda dele. Quem confere e vende é o aparelho do dono. Se ele sair, a janela fecha.
- **Publicado em 28/12/2026 com o ok do usuário,** nesta ordem: Worker `1c57fad0-7b19-4b46-bc99-378654c7bb58` e depois a web (`main` = `547c0b3`). O Worker anterior descarta a venda escolhida, e a visita ficaria em "Esperando a fazenda…". Para voltar atrás, a web volta antes (`git push --force origin 2309c61:main`) e depois o Worker (`npx wrangler rollback e9822196-d20e-4cad-967e-65b0936c8b5f`). O APK RC18 não tem estas melhorias; a RC19 tem.
- Se o dono ainda usa uma versão antiga, a venda escolhida é recusada e o estoque dele não muda (conferido com o código do `main`). "Vender tudo" funciona entre versões.
- Testes: 8 novos em `tests/recanto-caixa.test.mjs`. Unitários 181, Worker 45 e Rules 30, todos passando. No navegador, com dois aparelhos: venda própria, venda na fazenda do par e os dois com a janela aberta. **Não conferido:** celular de verdade.

### RC19 · melhorias do Recanto no APK (28/12/2026)

- Primeiro APK com a caixa de venda, a vila mais leve, os móveis só ao entrar em casa e a chegada na vila. O código do app é o mesmo da web no ar (`547c0b3`).
- APK `0.9.2-rc19` (59) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `802983A15A1094E1BDE155C2C9CF5CE3DAF34FA5B3D9D7A032726F7C6E44DAFC`, 26.784.646 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc19.apk` (notebook).
- O usuário abriu a RC19 no celular e autorizou a publicação. O arquivo da [Release RC19](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc19) foi baixado e o SHA-256 conferiu.
- **Publicada em 28/12/2026.** A `main` foi de `547c0b3` para `2280893`, e o `android-version.json` oferece a RC19 (59) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52374432246). A atualização é opcional, com versão mínima 46. Para voltar, restaure o `android-version.json` de `2309c61` (RC18).
- Vender itens escolhidos na fazenda do par só funciona se os dois estiverem na RC19 ou na web. Com a RC18 de um dos lados, use "Vender tudo".
- Falta saber do celular: fluidez na vila, e o toque nos botões − e + da caixa.

### Usar os móveis: sentar e dormir (29/12/2026, publicado na web e no APK RC20)

- **Sentar** em 9 móveis: poltrona, os quatro sofás, as duas cadeiras, a banqueta e o vaso. Nos sofás cabem os dois, cada um no seu lado.
- **Dormir** nas 4 camas. Seis segundos de sono devolvem 50 de energia, uma vez a cada 4 horas. Com os dois na mesma cama, a energia dos dois enche.
- **O sono só é gasto quando termina.** Levantar antes, ou deitar com a energia cheia, não gasta. Nesses casos o botão mostra "Deitar" ou o jogo avisa quanto falta para o próximo sono.
- **O par vê** a pessoa sentada, deitada e dormindo. Lugar usado aparece como "Ocupado".
- Quem está no móvel levanta se ele for mudado de lugar ou guardado, se a decoração abrir, ou ao ir para a vila.
- Quem visita sem o dono pode sentar e deitar, mas não recupera energia.
- **Testes:** 12 novos em `tests/recanto-moveis.test.mjs`. No navegador, com dois aparelhos: sofá, cama de casal, lugar ocupado, sair cedo, segundo sono, energia cheia, cama mudada de lugar, visita sem o dono, casa virada para o norte e telas de 667×375, 844×390 e 1180×700.
- **Teste de amizades mais confiável:** `social.emulator.test.mjs` sorteava números de Elo que podiam repetir os de uma rodada anterior guardada no emulador, e o teste das reações falhava de vez em quando. Agora os números não se repetem. O app não tinha esse problema.
- **Versão antiga do outro lado:** conferido só na mensagem. A versão no ar aceita a posição nova e ignora o `rest`, então mostra a pessoa sentada.
- **Publicado em 29/12/2026 com o ok do usuário,** nesta ordem: Worker `efc38417-a1cc-43c2-9c48-18aa24345f77` e depois a web (`main` = `068dc0b`, [deploy](https://github.com/Teasyzi/Elo-app/actions/runs/52509785013)). Os arquivos no ar são iguais aos do build testado. Cache do Service Worker: `elo-v37-0-rc1-51be63ce`. Para voltar atrás, a web volta antes (`git push --force origin 2280893:main`) e depois o Worker (`npx wrangler rollback 1c57fad0-7b19-4b46-bc99-378654c7bb58`). O APK RC19 não tem os móveis; a RC20 tem. Esse `push --force` também volta o `android-version.json` para a RC19; os celulares que já instalaram a RC20 continuam nela.
- **Não conferido:** celular de verdade e contas reais.

### RC20 · móveis da casa no APK (29/12/2026)

- Primeiro APK em que dá para sentar e dormir nos móveis. O código do app é o mesmo da web no ar (`068dc0b`).
- APK `0.9.2-rc20` (60) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `A3ED06DA302DE34E6E708E206C69064D24B050939ACF6DD242A26AC511206FE9`, 26.788.430 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc20.apk` (notebook).
- O usuário abriu a RC20 no celular e autorizou a publicação. O arquivo da [Release RC20](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc20) foi baixado e o SHA-256 conferiu.
- **Publicada em 29/12/2026.** A `main` foi de `068dc0b` para `50953ca`, e o `android-version.json` oferece a RC20 (60) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52543403609). A atualização é opcional, com versão mínima 46. Para voltar, restaure o `android-version.json` de `2280893` (RC19).
- Quem continuar na RC19 vê o par sentado na cama, em vez de deitado.
- Falta saber do celular: sentar e dormir com os dois na mesma casa, com contas reais.

### Gestos do casal (29/12/2026, publicado na web e no APK RC21)

Programado como no desenho aprovado (`../desenhos/gestos-do-casal.html`).

- **Abraço, beijo, dança e mãos dadas.** Com os dois de pé e perto, a foto do par ganha um coração, e é ali que se escolhe o gesto. Funciona na fazenda, dentro de casa e na Akai Ville.
- **Convite:** aparece na tela do par com "Aceitar" e "Agora não" e some em 12 segundos. Com uma janela aberta, vem um aviso, e o convite espera a janela fechar.
- **Abraço e beijo** terminam sozinhos em cerca de 4 segundos. **A dança** segue até alguém parar, pelo botão ou andando; a cada volta um dos dois gira e o outro bate palma. **De mãos dadas**, quem convidou guia, e qualquer um solta.
- **Energia:** o primeiro gesto do dia dá 20 para cada um, na fazenda da própria pessoa. Só conta a partir de 3 segundos de gesto. Com a energia cheia, o bônus fica guardado para outro gesto do mesmo dia.
- **Câmera:** chega perto e volta como estava. Se a pessoa mexer nela durante o gesto, fica como a pessoa deixou.
- **Avisos:** "Aqui não cabe" quando há parede ou móvel no caminho, e "precisa atualizar o Elo" quando o par está numa versão sem os gestos.
- Abrir uma janela ou ir para outro lugar encerra o gesto nos dois aparelhos.
- **Defeito antigo corrigido:** uma resposta que chegava depois do prazo deixava uma pessoa abraçando sozinha.
- **Testes:** 30 em `tests/recanto-gestos.test.mjs`. Unitários 219, Worker 45 e Rules 30, todos passando. No navegador, com dois aparelhos: os quatro gestos, recusar, cancelar, prazo vencido, janela aberta, parar pelo botão e andando, ir embora no meio, parede, dentro de casa, na vila, os dois no mesmo ponto e telas de 640×360 e 844×390. Também 17 casais com cabelos, chapéus e skins diferentes: em fantasias de cabeça grande, os capuzes encostam um no outro.
- **Publicado em 29/12/2026 com o ok do usuário,** nesta ordem: Worker `3c5b5d68-3a66-468d-80a6-e54479901f64` e depois a web (`main` = `e3b7c49`, [deploy](https://github.com/Teasyzi/Elo-app/actions/runs/52565990699)). O Worker vai antes porque o antigo descarta a marca que diz que o aparelho conhece os gestos, e todos veriam "precisa atualizar". Os arquivos no ar são iguais aos do build testado. Cache do Service Worker: `elo-v37-0-rc1-e91a8e25`.
- **Para voltar atrás,** a web volta antes (`git push --force origin 50953ca:main`) e depois o Worker (`npx wrangler rollback efc38417-a1cc-43c2-9c48-18aa24345f77`). Esse `push --force` também volta o `android-version.json` para a RC20; os celulares que já instalaram a RC21 continuam nela.
- **O APK RC20 não tem os gestos; a RC21 tem.** Quem joga com o par na RC20 vê "precisa atualizar o Elo".
- **Não conferido:** celular de verdade e contas reais.

### RC21 · gestos do casal no APK (29/12/2026)

- Primeiro APK com abraço, beijo, dança e mãos dadas. O código do app é o mesmo da web no ar (`e3b7c49`).
- APK `0.9.2-rc21` (61) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `730CC24FE56B0F11BB5EC9D32830DBA63E2043A1EB63D2DF3090656A4F703BD3`, 26.793.126 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc21.apk` (notebook).
- Os 481 arquivos do Recanto dentro do APK são iguais aos do projeto, e os 112 modelos baixados sob demanda também.
- O usuário abriu a RC21 no celular e autorizou a publicação. O arquivo da [Release RC21](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc21) foi baixado e o SHA-256 conferiu.
- **Publicada em 29/12/2026.** A `main` foi de `e3b7c49` para `7d24e26`, e o `android-version.json` oferece a RC21 (61) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52576312163). A atualização é opcional, com versão mínima 46. Para voltar, restaure o `android-version.json` de `50953ca` (RC20).
- Falta saber do celular: os gestos com os dois juntos, com contas reais, e se a tela trava no primeiro gesto na vila.

### Pesca de verdade (29/12/2026, publicada na web e no APK RC22)

Programada como no desenho aprovado (`../desenhos/pesca-de-verdade.html`). Regras, tabela de peixes e arquivos na §28.57 do `docs/RECANTO-DO-ELO.md`.

- **Lançar com força, esperar a sombra, lutar e mostrar o peixe.** A câmera desce para trás da pessoa. Na luta, segurar puxa e soltar afrouxa; a vara enverga, a linha muda de cor e o peixe grande salta.
- **12 espécies,** seis delas novas: piau, truta, bagre, tucunaré, pintado e pirarucu, com hora, estação ou lugar próprios.
- **Caixa de pesca:** cesto, álbum com recordes, iscas (minhoca e milho) e varas (bambu, fibra e carbono).
- **Os peixes são vendidos na caixa de venda.** A pesca não paga mais na hora nem usa o limite de 🪙 200 por dia: cada peixe fisgado custa 4 de energia.
- **O par vê a luta ao vivo,** inclusive em visita, onde cada um pesca para a própria fazenda.
- **Achado nos testes e corrigido antes de publicar:** a queda da sala ao vivo interrompia a pesca da visita, e o peixe passava por dentro do barco.
- **Testes:** 35 em `tests/recanto-pesca.test.mjs`. Unitários 258, Worker 45 e Rules 30, todos passando. No navegador: píer e margem, os dois lagos, gelo, sem energia, sem isca, linha arrebentada, barco no caminho, dois dedos, teclado, perda de foco, compra de vara, venda, minhocas ao arar e colher, dois aparelhos na mesma fazenda com queda da sala no meio da luta, e telas de 667×375, 844×390 e 1366×768.
- **Custo no notebook:** a luta usa cerca de 0,6 ms de conta por quadro, contra 0,3 ms parado.
- **Publicada em 29/12/2026 com o ok do usuário,** nesta ordem: Worker `f2c7e069-429f-4b82-94e2-a986a041b7db` e depois a web (`main` de `7d24e26` para `e66ee39`, [deploy](https://github.com/Teasyzi/Elo-app/actions/runs/52599813721)). O Worker vai antes porque o antigo descarta os dados novos da luta e não conhece os peixes novos. Rules não mudaram. Os arquivos no ar são iguais aos do build testado, com o modelo e as fotos. Cache do Service Worker: `elo-v37-0-rc1-6b3fb896`.
- **Para voltar atrás,** a web volta antes (`git push --force origin 7d24e26:main`) e depois o Worker (`npx wrangler rollback 3c5b5d68-3a66-468d-80a6-e54479901f64`). Os peixes, as iscas e a vara continuam guardados na fazenda, mas só voltam a aparecer com a versão nova.
- **O APK RC21 não tem a pesca nova; a RC22 tem.** Quem continuar na RC21 vê a vara, a linha e a boia do par, mas não as espécies novas.
- **Não conferido:** celular de verdade e contas reais.

### RC22 · pesca de verdade no APK (29/12/2026)

- Primeiro APK com a pesca nova. O código do app é o mesmo da web no ar (`e66ee39`).
- APK `0.9.2-rc22` (62) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `016C1D377F1B23C9F1567EB40B65806FDC5330CD07B6A1D279CE5C3B1649506A`, 26.952.123 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc22.apk` (notebook).
- Os 498 arquivos do Recanto dentro do APK são iguais aos do projeto, e os 112 modelos baixados sob demanda também.
- O usuário abriu a RC22 no celular e autorizou a publicação. O arquivo da [Release RC22](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc22) foi baixado e o SHA-256 conferiu.
- **Publicada em 29/12/2026.** A `main` foi de `e66ee39` para `b020cf6`, e o `android-version.json` oferece a RC22 (62) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52602236181). A atualização é opcional, com versão mínima 46. Para voltar, restaure o `android-version.json` de `e66ee39` (RC21).
- Falta saber do celular: se segurar o botão é confortável numa luta longa, a venda dos peixes e os dois pescando juntos, com contas reais.

### Vender peixes (29/12/2026, publicado na web e no APK RC23)

Programado como no desenho aprovado (`../desenhos/vender-peixes.html`). Regras, valores e arquivos na §28.58 do `docs/RECANTO-DO-ELO.md`.

- **Feira com aba de peixes.** Três peixes por dia têm preço especial (+50%, +25% e −20%). A barraca verde mostra esses peixes no gelo e a placa "Peixe do dia". Agora dá para escolher a quantidade antes de vender, também nas colheitas.
- **Pedido da Nami.** Uma vez por dia, ela pede para ver um peixe de certo tamanho. A pessoa fica com o peixe e recebe moedas, 3 minhocas e um quarto de coração. Ela também conta qual peixe a feira vai querer amanhã.
- **Presentear moradores com peixe.** Cada um tem seu preferido e uma fala para ele. O morador segura o peixe na conversa.
- **Quarto papel no mural,** só de peixe.
- **Dar o peixe para o par** na ficha de "Pesquei!", quando os dois estão a até 4 m. O peixe só sai do cesto de quem deu quando chega no cesto do par.
- **A ficha de "Pesquei!"** avisa quando a feira paga melhor e quando o peixe serve para a Nami. A caixa de venda também avisa da feira e do mural.

**Diferenças em relação ao desenho:**
- Se o cesto do par estiver cheio ou a conexão cair, o peixe continua com quem deu, e aparece um aviso.
- O balão do par some durante as conversas da vila. No celular ele cobria a primeira resposta.

**Achado e corrigido no caminho (já estava no ar com a pesca nova):** ao pescar na margem ao lado da ferraria, o telhado tapava a tela inteira. A câmera agora escolhe o lado livre.

- **Testes:** 40 novos (33 em `tests/recanto-peixaria.test.mjs` e 7 em `tests/recanto-presente.test.mjs`) e 1 a mais na pesca. Unitários 299, Worker 45 e Rules 30, todos passando.
- **No navegador:** feira, mural, caixa de venda, Nami (pedido, peixe pequeno, peixe certo, entrega), presentes para os cinco moradores e a bota recusada. Com dois aparelhos na mesma fazenda: dar, receber, receber no meio de uma pesca, cesto cheio e par longe. Telas de 844×390, 390×844 e 1366×768.
- **Publicado em 29/12/2026 com o ok do usuário,** nesta ordem: Worker `14c41d8c-75c9-4bf5-9e7e-0e8e99f4009d` e depois a web (`main` de `b020cf6` para `d01d9f0`, [deploy](https://github.com/Teasyzi/Elo-app/actions/runs/52614088667)). O Worker foi antes porque o antigo descarta a mensagem do presente. Rules não mudaram. Os arquivos no ar são iguais aos do build testado. Cache do Service Worker: `elo-v37-0-rc1-bb6b5d36`; abre também sem rede.
- **Para voltar atrás,** a web volta antes (`git push --force origin b020cf6:main`) e depois o Worker (`npx wrangler rollback f2c7e069-429f-4b82-94e2-a986a041b7db`). O pedido da Nami e o papel de peixe continuam guardados na fazenda, sem aparecer.
- **Quem estiver no APK RC22** continua jogando normalmente, mas não tem nada disto; o botão de dar o peixe não aparece para o par dele.
- **Não conferido:** celular de verdade e contas reais.

### RC23 · vender peixes no APK (30/12/2026)

- Primeiro APK com "Vender peixes" e com a correção da câmera da pesca ao lado da ferraria. O código do app é o mesmo da web no ar (`d01d9f0`).
- APK `0.9.2-rc23` (63) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `9BC14F957713B14000081E142BAE53DAE581EBC19A701F740AE974C8CD8A0320`, 26.961.151 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc23.apk` (notebook).
- Os 498 arquivos do Recanto dentro do APK são iguais aos do projeto, e os 112 modelos baixados sob demanda também.
- O usuário abriu a RC23 no celular e autorizou a publicação. O arquivo da [Release RC23](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc23) foi baixado e o SHA-256 conferiu.
- **Publicada em 30/12/2026.** A `main` foi de `d01d9f0` para `4e526f2`, e o `android-version.json` oferece a RC23 (63) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52737921795). A atualização é opcional, com versão mínima 46. Para voltar, restaure o `android-version.json` de `d01d9f0` (RC22).
- Falta saber do celular: vender na feira, o pedido da Nami e dar o peixe para o par, com contas reais.

### Recanto · O começo do jogo e Akai Ville a dois (30/12/2026)

Programado como no desenho aprovado (`../desenhos/comeco-do-jogo.html`). Regras e arquivos na §28.59 do `docs/RECANTO-DO-ELO.md`.

- **A casa já vem com cama, guarda-roupa, geladeira e fogão.** Quem já joga recebe os que faltam em "Guardados", e o jogo avisa até a pessoa colocar todos (pedido do usuário).
- **A primeira roupa é presente:** 1 de 3, ao abrir o guarda-roupa.
- **Objetivos guiados** no lugar das 11 telas de tutorial, com seta, prêmio e sempre um próximo passo. A pesca entra enquanto o trigo cresce.
- **"Como ganhar moedas"** ao tocar nas moedas.
- **Geladeira** para escolher o que comer.
- **Akai Ville a dois:** convite na placa, também durante a visita; os dois chegam lado a lado e cada um volta para onde estava.
- **Plantação com entrada do lado da casa.**

**Diferenças em relação ao desenho:**
- O convite para a vila usa a mesma faixa do convite de abraço, embaixo da tela.
- Se o par ainda não abriu o Recanto, o objetivo "Visite a fazenda do seu amor" é pulado, para ninguém ficar preso nele.

**Achado e corrigido no caminho:** com o dono na vila e o par na fazenda dele, o botão do coração dizia "Na própria fazenda". Agora diz "Na sua fazenda".

- **Testes:** 39 novos, em `recanto-comeco`, `recanto-objetivos`, `recanto-caminho` e `recanto-viagem`. Unitários 338, Worker 45 e Rules 30, todos passando.
- **No navegador:** o começo inteiro com conta nova, seguindo só a seta; os objetivos seguintes, até o galinheiro, com moedas e progresso preparados; o aviso dos móveis com uma fazenda antiga; e dois aparelhos na vila (recusar, aceitar de dentro de casa, com janela aberta, cada um na sua fazenda, voltar um de cada vez, abraço na vila). Telas de 844×390, 667×375 e 1100×760.
- **Publicado em 30/12/2026 com o ok do usuário,** nesta ordem: Worker `bb621684-b4f6-44e3-a7d1-fa3d25915b81` e depois a web (`main` de `4e526f2` para `fbab8c6`, [deploy](https://github.com/Teasyzi/Elo-app/actions/runs/52752085000)). O Worker foi antes porque o antigo descarta o convite para a vila. Rules não mudaram. Os 638 arquivos no ar são iguais aos do build testado. Cache do Service Worker: `elo-v37-0-rc1-b16aa627`.
- **Para voltar atrás,** a web volta antes (`git push --force origin 4e526f2:main`) e depois o Worker (`npx wrangler rollback 14c41d8c-75c9-4bf5-9e7e-0e8e99f4009d`). Os móveis e as roupas de presente continuam com quem já recebeu.
- **Quem estiver no APK RC23** continua jogando normalmente, mas sem nada disto; para o par dele, a placa só mostra "Ir para Akai Ville".
- **O painel de navegador do Claude** não registra Service Worker de site nenhum (o mesmo erro aparece em squoosh.app). O arquivo no ar é igual ao do build.
- **Não conferido:** celular de verdade e contas reais.

### RC24 · o começo do jogo e Akai Ville a dois no APK (30/12/2026)

- Primeiro APK com a casa mobiliada, os objetivos guiados e o convite para Akai Ville. O código do app é o mesmo da web no ar (`fbab8c6`).
- APK `0.9.2-rc24` (64) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `D8B9F1EC2BCC906B8A95F6270EFBFA95FAABEC2B2BAE138001BC5E01AEB91A8B`, 26.974.187 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc24.apk` (notebook).
- Os 498 arquivos do Recanto dentro do APK são iguais aos do projeto, e os 112 modelos baixados sob demanda também.
- O usuário abriu a RC24 no celular e autorizou a publicação. O arquivo da [Release RC24](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc24) foi baixado e o SHA-256 conferiu.
- **Publicada em 30/12/2026.** A `main` foi de `fbab8c6` para `bb021a8`, e o `android-version.json` oferece a RC24 (64) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52753665063). A atualização é opcional, com versão mínima 46. Para voltar, restaure o `android-version.json` de `fbab8c6` (RC23).
- Falta saber do celular: o aviso dos móveis, os objetivos e a ida a dois a Akai Ville, com contas reais.

### Cozinhar no fogão e jantar a dois (30/12/2026, publicado na web)

Desenho aprovado e programado no mesmo dia. Regras, tabela de pratos e arquivos na §28.60 do `docs/RECANTO-DO-ELO.md`.

- **O fogão cozinha:** caderno com 12 receitas à vista desde o começo, panela com dois toques e prato caprichado para quem acerta os dois.
- **Os pratos enchem mais que a comida crua** e vendem por pouco mais que os ingredientes.
- **Jantar a dois:** um prato serve os dois, com a energia inteira para cada um. Com mesa e cadeiras, eles sentam e a câmera chega perto.
- **Quem visita também cozinha,** com a própria mochila.
- **O jogo avisa:** objetivo do primeiro pão para quem está começando e uma janela para quem já joga.

**Achados e corrigidos no caminho:**
- A porta de casa ficava aberta para quem sentava perto dela e tapava a câmera.
- Na visita, a faixa "Jogando com..." ficava por cima do título da geladeira, da loja e do caderno.
- Na caixa de venda, nome comprido era cortado com "…"; agora quebra a linha.
- O personagem ia para a cama com o item escolhido nas mãos.
- O inventário tinha limite de 64 itens diferentes nas Rules; passou para 128.

- **Testes:** 61 novos, em `recanto-cozinha`, `recanto-jantar`, `recanto-objetivos` e `recanto-comeco`. Unitários 399, Worker 45 e Rules 30, todos passando.
- **No navegador, com dois aparelhos (844×390):** as 12 receitas na panela e no prato; convite aceito e recusado; jantar em pé, na mesinha (frente a frente e em canto) e na mesa grande; quem visita cozinhando e convidando a dona da casa; venda de um prato; objetivo do pão; as duas versões da janela de aviso. O caderno também em 1180×820 e 640×360.
- **Publicado em 30/12/2026 com o ok do usuário,** nesta ordem: Rules (`firebase deploy --only firestore:rules`), Worker `72c3497b-d02f-45ff-a6c6-f6207fb729a1` e web (`main` de `bb021a8` para `c053228`, [deploy](https://github.com/Teasyzi/Elo-app/actions/runs/52770974901)). As Rules foram antes por causa do limite de itens, e o Worker antes da web porque o antigo descarta o convite para comer junto.
- **Conferido no ar:** as Rules de antes eram iguais às de `bb021a8`, e as de agora são iguais às do commit; as rotas do Worker respondem; os 639 arquivos do site são iguais aos do build testado, e a tela de login abre. Cache do Service Worker: `elo-v37-0-rc1-3e13617d`.
- **Para voltar atrás,** a web volta antes (`git push --force origin bb021a8:main`) e depois o Worker (`npx wrangler rollback bb621684-b4f6-44e3-a7d1-fa3d25915b81`). As Rules ficam: só aceitam mais itens, e voltar o limite pararia de salvar quem já passou de 64.
- **Quem estiver no APK RC24** continua jogando normalmente, mas sem o fogão; para o par dele, o convite para comer junto não aparece.
- **Não conferido:** celular de verdade e contas reais.

### RC25 · o fogão e o jantar a dois no APK (30/12/2026)

- Primeiro APK com o fogão que cozinha e o jantar a dois. O código do app é o mesmo da web no ar (`c053228`).
- APK `0.9.2-rc25` (65) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `93093CD296814514064FB998DF91C7E6124B4CFE0D60417BA692266B41DEEC16`, 27.014.176 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc25.apk` (notebook).
- Os 499 arquivos do Recanto dentro do APK são iguais aos do projeto, e os 112 modelos baixados sob demanda são iguais aos do site.
- O usuário abriu a RC25 no celular e autorizou a publicação. O arquivo da [Release RC25](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc25) foi baixado e é igual ao gerado.
- **Publicada em 30/12/2026.** A `main` foi de `c053228` para `6709e8d`, e o `android-version.json` oferece a RC25 (65) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52785637468). A atualização é opcional, com versão mínima 46. Para voltar, restaure o `android-version.json` de `c053228` (RC24).
- Falta saber do celular: cozinhar um prato e o jantar a dois, com contas reais.

### O segredo do Recanto: o começo e o capítulo 1 (30/12/2026)

Pedido do usuário: o jogo não chama a atenção, e ninguém fica com vontade de voltar. Desenho aprovado em `../desenhos/segredo-do-recanto.html`. Regras na §28.61 do `docs/RECANTO-DO-ELO.md`. **Publicado em 30/12/2026 na web e no APK RC26.** Os capítulos 2 a 5 não estão programados.

- **Começo:** a câmera segue um fio vermelho da árvore até a plantação. Na primeira colheita, alguém bate de dentro da árvore. Quem já joga encontra a árvore na próxima vez que abrir.
- **Capítulo 1:** o bilhete rasgado entre os dois celulares, a senha de batidas, o Nó, os três pedidos, o despertar e a sala da árvore.
- **Quem está sem par, ou com o par ausente,** não fica preso: a Cora entrega a outra metade, e depois de 1 dia dá para puxar o fio pelos dois.
- **Surpresa do dia:** garrafa, galinha fujona ou estrela caída, a mesma para o casal. Móvel novo: luminária de estrela, que não está à venda.
- **"Até já":** ao sair, o jogo mostra o que ficou esperando.
- **Avisos:** "O segredo de vocês" e "Colheita pronta", com no máximo dois por dia e nenhum entre 22h e 8h. Cada um tem a sua chave, no Elo e nas Configurações do Recanto.

**Diferenças em relação ao desenho**
- O fim do capítulo diz que o capítulo 2 ainda está sendo escrito, e não "amanhã".
- Os pedidos são entregues na árvore.
- A galinha vem andando atrás da pessoa, em vez de ir no colo.
- Os textos usam o nome sem artigo ("Ana deixou", e não "A Ana deixou").

**Corrigido durante os testes**
- Quem já jogava via a chegada de quem está começando, em vez de a árvore aparecer.
- O aviso dos enfeites que voltaram para Guardados aparecia antes ou no meio do vídeo da árvore.
- Aviso comprido sumia em 1,9 s; agora o tempo acompanha o tamanho da frase.
- A luz rosa da árvore mudava o número de luzes da cena, e a tela congelava por meio segundo.
- A copa da árvore tapava quem andava atrás dela; agora abre uma janela em volta da pessoa.
- Um dos lugares da galinha ficava dentro do lote do galinheiro.

- **Testes:** 101 novos, em `recanto-segredo`, `recanto-segredo-roteiro`, `recanto-segredo-cena`, `recanto-surpresa`, `recanto-avisos`, `notices` e nas Rules. Unitários 488, Worker 56 e Rules 31, todos passando.
- **No navegador, com servidor de teste local:** o capítulo inteiro com dois aparelhos e com uma pessoa sem par; uma fazenda antiga com enfeites na frente da árvore; as três surpresas, inclusive deixar para o par; a visita; o "Até já"; e a abertura pelo link do aviso. Telas de 1280×800, 844×390 e 667×375, por toque e teclado.
- **Não conferido:** celular de verdade, contas reais e um aviso chegando num aparelho.
- **Ordem de publicação:** Rules, Worker, web e APK. Com as Rules ou o Worker antigos, a árvore não responde.
- **Rules publicadas em 30/12/2026 com o ok do usuário.** As de antes eram iguais às de `6709e8d`, e as de agora são iguais às de `6e62975`: só entrou a leitura do avanço pelo casal. Quem não está logado recebe 403. O app no ar não usa essa parte ainda.
- **Worker publicado em 30/12/2026 com o ok do usuário:** versão `336a14d2-db5f-4fc2-aed6-a8a4b2852fb7`, código de `6e62975`. As sete rotas conferidas respondem igual a antes. O envio de notificações mudou de arquivo (`push.js`) e ainda não foi conferido com conta real. Para voltar: `npx wrangler rollback 72c3497b-d02f-45ff-a6c6-f6207fb729a1`.
- **Web publicada em 30/12/2026 com o ok do usuário:** `main` de `6709e8d` para `34bb9d4` ([deploy](https://github.com/Teasyzi/Elo-app/actions/runs/52810279867)). Os 640 arquivos do site são iguais aos do build testado, a tela de login abre e o arquivo do jogo carrega. Cache do Service Worker: `elo-v37-0-rc1-c8a57887`. O navegador usado na conferência não registra o Service Worker, e já era assim com a versão anterior.
- **Para voltar atrás,** a web volta antes (`git push --force origin 6709e8d:main`) e depois o Worker. As Rules ficam.
- **Quem estiver no APK RC25** continua jogando sem a árvore. No par misto, quem joga pela web vê a história; depois de 1 dia, a Cora e o puxão pelos dois deixam ela seguir.

### RC26 · o segredo do Recanto no APK (30/12/2026)

- Primeiro APK com a árvore, o capítulo 1, a surpresa do dia e os avisos que abrem direto no jogo. O código do app é o mesmo da web no ar (`34bb9d4`).
- APK `0.9.2-rc26` (66) passou nas quatro verificações de abertura e usa o certificado do manifesto. SHA-256 `0D2BCB92826D615E1C209585AF34DD8971933D5200106DAD72B3266B8C3AAB3C`, 27.057.302 bytes, em `android/app/build/outputs/apk/release/app-android-release-0.9.2-rc26.apk` (notebook).
- Os 500 arquivos do Recanto dentro do APK são iguais aos do projeto, e os 112 modelos baixados sob demanda são iguais aos do site.
- O usuário abriu a RC26 no celular e autorizou a publicação. O arquivo da [Release RC26](https://github.com/Teasyzi/Elo-app/releases/tag/v0.9.2-rc26) foi baixado e é igual ao gerado.
- **Publicada em 30/12/2026.** A `main` foi de `34bb9d4` para `0738222`, e o `android-version.json` oferece a RC26 (66) no GitHub e no [site](https://github.com/Teasyzi/Elo-app/actions/runs/52818031673). A atualização é opcional, com versão mínima 46. Para voltar, restaure o `android-version.json` de `34bb9d4` (RC25).
- Falta saber do celular: a história com contas reais, um aviso chegando e abrindo o jogo, e a velocidade perto da árvore.
