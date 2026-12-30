# Recanto do Elo — documento de desenho

Jogo de fazenda em 3D dentro do Elo. Substitui o item "Jardim do Elo" do backlog da Etapa 5.
Estado (09/12/2026): **liberado para todos como BETA** na V37 (cartão na Home; ferramentas de teste e câmbio por Elo Coins só no Sandbox de ADM). Antes: **Fase 0 (protótipo técnico) pronta para teste no Sandbox de ADM** (seção 11), já com os personagens **Ultimate Modular** (seção 12).

É um jogo **original** do gênero "fazendinha aconchegante" (plantar, colher, vender, decorar, criar animais, pescar). Nada de mapas, personagens, arte, itens ou música de jogos existentes.

---

## 1. Decisões tomadas

| Tema | Decisão |
|---|---|
| Visual | **3D low poly**, câmera fixa em 3/4 (estilo maquete), **Three.js**. A lógica do mundo é em grade (canteiros, cercas, caminhos). |
| Peso no app | O jogo é **carregado só quando a pessoa entra** no Recanto (import dinâmico); o resto do app não fica mais pesado. |
| Personagens | **2 corpos (homem e mulher)** com o **mesmo esqueleto** (as mesmas animações servem para os dois) e a **mesma cabeça** (cabelos, chapéus, barbas e óculos são modelados uma vez só). |
| Rosto | **Desenhado sobre a cabeça 3D** (textura): cobre todos os olhos, sobrancelhas e bocas do avatar e permite expressões (piscar, feliz ao colher). |
| Nascimento | Na **primeira entrada**, o personagem é montado a partir do avatar do app. O jogo pergunta o corpo (homem/mulher) uma vez, porque o app não guarda gênero. Depois disso é **independente** do avatar. |
| Guarda-roupa | Móvel **comprado para a casa** com a moeda da fazenda. Antes dele, o visual fica o de nascimento. Com ele: trocar roupas, cabelo, cores, acessórios e o corpo. **Tudo o que existe no avatar do app é grátis** no guarda-roupa; itens exclusivos do jogo (chapéu de palha, botas, avental, roupas de festival) são comprados. |
| Fazendas | **Cada pessoa tem a sua**, salva na conta dela (não no Elo). Se o Elo acabar, a fazenda continua. |
| Portal | Aparece na fazenda **quando a pessoa está num Elo** e leva à fazenda do parceiro. Num Elo novo, liga ao novo parceiro; sem Elo, fica apagado. |
| Sem Elo | **Joga normalmente** e junta moeda da fazenda; só troca por Elo Coins dentro de um Elo. |
| Tempo | **Um dia no jogo = 20 min reais** (~15 de dia, ~5 de noite), relógio global igual para todos, correndo mesmo com o app fechado. **Plantas crescem em horas reais.** **Estação = 1 semana real.** Sem "dormir para passar o dia". |
| Energia | Barra que recarrega com o tempo real (cheia em ~2 h) e mais rápido comendo o que se planta/cozinha. |
| Economia | **Moeda própria da fazenda.** Câmbio **10 moedas da fazenda = 1 Elo Coin**, **até 50 Elo Coins por dia por pessoa**, pelo Worker. Depois do limite, a moeda continua valendo dentro do jogo. **Vales** só como prêmios raros (festivais, missões da fazenda). |
| Qualidade | Presets **Baixo / Médio / Alto** + **Automático** (padrão), salvos **no aparelho**. |
| Tela | **Celular deitado (paisagem)**; em pé, o jogo pausa e mostra "Gire o celular". Abre em **tela cheia** (celular e computador), com botão para sair/voltar. |

## 2. O mundo e o tempo

- **Relógio do dia:** calculado do horário do servidor (UTC), `(agora mod 20 min)`. O casal sempre vê a mesma hora do jogo, em qualquer fuso.
- O dia controla luz e rotina: lojas que abrem e fecham, peixes e vaga-lumes noturnos, animais que dormem.
- **Plantas** (valores iniciais, ajustar no protótipo):
  - rápidas: 1 a 2 h
  - médias: 4 a 8 h
  - especiais: 12 a 24 h
- **Estações:** primavera, verão, outono e inverno, uma por semana real, em ciclo de 4 semanas. Cada estação tem culturas próprias.
- Os números (tempos, preços, câmbio, limite) ficam em `shared/` para ajustar sem mexer no jogo.

## 3. Personagem e itens do avatar

Base: avatar **DiceBear avataaars** (opções em `src/profile/avatar-options.js`). Conversão para 3D:

| No avatar | Quantidade | No jogo |
|---|---|---|
| Cores (pele, cabelo, barba, roupa, acessório) | livres | Pintadas no material das peças |
| Olhos / sobrancelhas / boca | 12 / 13 / 12 | Textura do rosto |
| Cabelos e chapéus (`topVariant`, inclui hijab, turbante, gorros, chapéu) | 34 | ~22 modelos com variações (dreads ×3, gorros ×4, lisos ×2…) |
| Barba e bigode | 5 | Modelos |
| Óculos e tapa-olho | 7 | Modelos |
| Roupas | 9 | Modelos, 1 versão por corpo (18) |
| Estampas | 10 | Textura aplicada na roupa |
| Peças do Elo (`src/profile/avatar-pieces.js`) | 38 | A mais parecida do jogo (`appearance.js`). Boné vira chapéu; brinco, enfeite e estampa ainda não têm par |

- Quem usa o **avatar antigo** (SVG manual) é convertido para o item mais parecido.
- O catálogo é entregue **em ondas**; enquanto uma peça não existe, o jogo usa a mais parecida.

## 4. Portal e visitas

Visitas **assíncronas** (o dono não precisa estar online). Jogar juntos ao mesmo tempo é a Fase 5.

| O visitante pode | O visitante não pode |
|---|---|
| Regar as plantas ("regado com carinho": crescem um pouco mais rápido) | Colher |
| Fazer carinho nos animais | Vender |
| Deixar presentes na caixa de correio | Pegar itens |
| Deixar um bilhete numa placa | Mexer na plantação ou na casa |

O dono recebe notificação ("Fulano visitou sua fazenda e regou 12 plantas") pelo `createPartnerNotification`, com um tipo novo na tabela de preferências (app e Worker).

## 5. Economia e segurança

- O jogo roda no aparelho, então o que ele grava pode ser forjado. A proteção principal é o **limite**: Elo Coins só entram pelo Worker, no câmbio, com teto de 50 por dia por pessoa. Assim, quem trapacear ganha no máximo o mesmo que um jogador honesto.
- **Recomendação:** o Worker faz só o que mexe em Elo Coins ou na fazenda de outra pessoa:
  - o câmbio, com o limite;
  - uma checagem de plausibilidade (a moeda trocada não pode passar do que daria para ganhar no tempo desde a última troca);
  - as ações de visita.

  Plantar, colher e vender ficam no app, validados por formato nas Rules. Validar cada colheita no servidor fica como opção se aparecer abuso.
- As Elo Coins continuam em `relationships/{id}.users.{uid}.coins`, como hoje.

## 6. Qualidade gráfica

| | Baixo | Médio | Alto |
|---|---|---|---|
| Resolução | 70% | 100% | até 2× (telas nítidas) |
| Sombras | "mancha" sob personagens | sol nos personagens (mapa 1024) | suaves em tudo (2048) |
| Iluminação | já pintada no cenário | + dia/noite | + brilho e reflexo leve na água |
| Efeitos | nenhum | poucos | vaga-lumes, partículas, brilho |
| Bordas serrilhadas | sem correção | MSAA (antialias do WebGL) | MSAA |
| FPS | 30 | 30 | 60 |

- **Automático:** mede uns 3 s na primeira abertura e escolhe o nível. Se o jogo travar por um tempo, baixa um nível.
- Em todos os níveis:
  - luz do cenário pintada nos modelos;
  - objetos repetidos desenhados juntos (instancing);
  - o jogo para de desenhar quando há um menu aberto;
  - opção de economia de bateria.

## 7. Arquitetura (proposta)

- **App:** `src/recanto/` com:
  - `index.js` (entrada leve, abre o jogo com `import()`);
  - `engine/` (renderizador, qualidade, câmera, entrada por toque: joystick e botão de ação);
  - `world/` (mapa, plantas, relógio);
  - `player/` (personagem, montagem a partir do avatar);
  - `ui/` (inventário, lojas, guarda-roupa).

  Segue as regras do projeto: nada roda no topo dos módulos; eventos com `data-click`; CSS no fim de `runtime.css` com as variáveis do tema.
- **Compartilhado:** `shared/recanto.js` com:
  - catálogo de culturas e itens;
  - tempos e preços;
  - relógio;
  - câmbio e limite.
- **Dados:**
  - `userProfiles/{uid}/recanto/*`: estado da fazenda, personagem, casa e inventário. O dono lê e grava; o parceiro do Elo atual só lê.
  - Caixa de correio e regas de visitante: gravadas pelo Worker.
- **Worker:** `cloudflare-worker/src/recanto.js` (`/recanto`):
  - `recanto.exchange`
  - `recanto.visit.water`
  - `recanto.visit.gift`
  - `recanto.visit.note`

  Tudo dentro de `runFirestoreTransaction`. Testes em `cloudflare-worker/test/recanto.emulator.test.mjs`.
- **Modelos 3D:**
  - formato glTF/GLB comprimido (`gltf-transform`);
  - servidos com o app, baixados na primeira entrada e guardados no aparelho;
  - a decidir: incluir no APK ou buscar no R2.

## 8. Fases

0. **Protótipo técnico:**
   - um pedaço de terra;
   - os dois corpos com alguns cabelos e roupas, pintados a partir do avatar;
   - joystick;
   - plantar e colher uma cultura;
   - presets de qualidade com medição de FPS.

   Sem salvar no servidor. Objetivo: aprovar o visual e o desempenho no celular.
1. **Base:**
   - mapa da fazenda e ferramentas (enxada, regador, foice);
   - ~8 culturas, estações, energia;
   - loja de sementes, caixa de venda, inventário;
   - casa simples e ciclo dia/noite;
   - save no Firestore.
2. **Ligação com o Elo:**
   - câmbio por Elo Coins (Worker, limite);
   - portal e visitas, com notificações;
   - guarda-roupa com o catálogo do avatar (primeiras ondas).
3. **Vida na fazenda:**
   - animais e máquinas (geleia, queijo);
   - cozinhar (recupera energia);
   - casa decorável e itens exclusivos.
4. **Mundo:**
   - pesca (minigame);
   - mina ou área de coleta;
   - vila com personagens originais;
   - festivais de estação com vales.
5. **Juntos:**
   - os dois na mesma fazenda ao mesmo tempo;
   - visitar fazendas de Elos amigos (conversa com Liga de Casais / Batalha de Elos).

## 9. Arte e ferramentas

- **Base CC0** (grátis, uso comercial, sem crédito obrigatório):
  - Quaternius *Universal Base Characters*: corpos-base, esqueleto humanoide, 20 penteados, glTF;
  - *Modular Character Outfits – Fantasy*: roupas de fantasia/festival;
  - KayKit: animações;
  - Quaternius *LowPoly Animated Animals*: animais de fazenda, em FBX, precisa converter.
- **O que falta fazer ou adaptar:**
  - roupas do dia a dia;
  - hijab, turbante, gorros, chapéu;
  - barbas, óculos;
  - parte dos cabelos.
- **Ferramentas:**
  - Blender portátil, operado por scripts (só a partir da Fase 2);
  - IAs de 3D (Tripo, Meshy, Hunyuan3D) para peças pontuais, conferindo a licença;
  - `gltf-transform` para comprimir.
- **Downloads só com aprovação do usuário**, informando arquivo, origem e tamanho.

### Downloads do protótipo (Fase 0)
1. ✅ `three` 0.187 (npm): motor 3D.
2. ✅ `@gltf-transform/cli` 4.5.1 (npm, dev): compressão dos modelos.
3. ✅ Pacotes do Quaternius (CC0), baixados pelo usuário em `Elo-NEW/assets-quaternius/`:
   - em uso: Ultimate Modular Men/Women (seção 12);
   - para as próximas fases:
     - Stylized Nature MegaKit (versão grátis, 68 de 116 modelos);
     - Nature Crops;
     - Farm Buildings;
     - House Interior;
     - Furniture;
     - Animated Animals;
     - Universal Animation Library 1 e 2;
   - Universal Base Characters: grátis só com os corpos "super-herói", não será usado.
   - Pelas pastas do Google Drive, o download sem login dá "cota excedida"; precisa baixar pelo navegador do usuário.

## 10. Ainda a definir (com o protótipo em mãos)
- Lista de culturas por estação, preços e tempos exatos.
- Layout do mapa da fazenda e da casa.
- Estilo de sombreamento (cores chapadas ou "toon").
- Onde ficam os modelos (APK ou R2) e o tamanho máximo do download.
- Como o app trata hoje quem está sem Elo (confirmar antes da Fase 1).

## 11. Protótipo (Fase 0)

**Onde fica:**
- Card **"Recanto do Elo · protótipo"** na Home, seção "Juntos", visível só no Sandbox de ADM.
- `three` entra num pedaço separado do build (`game-*.js`, ~145 KB comprimido), baixado só ao abrir o Recanto.

**Arquivos:**
| Arquivo | O que faz |
|---|---|
| `shared/recanto.js` | Relógio (dia de 20 min, estação semanal), câmbio, limite, cultura de teste |
| `src/recanto/index.js` | Card da Home e `openRecanto()` (import dinâmico) |
| `src/recanto/game.js` | Cena, HUD, joystick e teclado, canteiro, dia e noite, laço com limite de FPS e qualidade automática |
| `src/recanto/character.js` | Personagem provisório (formas simples + rosto desenhado), animação de andar, piscar e expressão feliz |
| `src/recanto/appearance.js` | Avatar do app (DiceBear ou o antigo) → aparência do jogo |
| `src/recanto/quality.js` | Níveis Baixo, Médio e Alto, medição e preferência salva no aparelho |
| `src/recanto/immersive.js` | Tela cheia (pedida no clique do card) e trava em paisagem onde o navegador deixa |

**Tela:**
- O jogo pede tela cheia no próprio clique do card (o navegador exige um gesto do usuário) e tenta travar em paisagem (Chrome/Android, só em tela cheia).
- Em aparelho de toque segurado em pé, o jogo pausa e mostra **"Gire o celular"**. No iPhone isso é o normal, porque o Safari não tem tela cheia nem trava de orientação; com a trava de rotação do iPhone ligada, a pessoa precisa desligar.
- No computador nunca aparece o aviso. O botão ⛶ e o F11 entram e saem da tela cheia. Esc só fecha o que estiver aberto (§28.23).
- No APK a tela não está travada em retrato no `AndroidManifest`, então gira com o sensor. Se a tela cheia do WebView não travar a orientação, uma opção para a publicação é o plugin `@capacitor/screen-orientation` (exige APK novo).

**O que dá para fazer:**
- Escolher o corpo na primeira entrada; a aparência vem do avatar.
- Andar com o joystick (ou WASD / setas no computador).
- No canteiro 4×3: **Arar → Plantar → Regar → Crescendo x% → Colher**.
- **Vender** na caixa (+45 moedas da fazenda por rabanete-rosa).
- Ver o portal (aviso "Fase 2").
- **Pular:** botão ao lado da ação, ou Espaço no computador. **Ação:** E/Enter. **Esc:** fecha o menu aberto; sem menu, abre as Configurações.
- **Câmera:** arrastar gira em volta do personagem; pinça ou roda do mouse dá zoom (0,6× a 1,45×); dois toques rápidos voltam ao padrão. O joystick sempre anda para a frente da câmera.

**Configurações (engrenagem):**
- qualidade (Automático, Baixo, Médio, Alto), com FPS, resolução e tipo de sombra;
- só no protótipo:
  - **Crescimento ×60**: a planta de 1 h cresce em 1 min;
  - **Avançar 5 min**: adianta o relógio do jogo para ver dia e noite;
  - **Refazer personagem**;
  - **Limpar canteiro**.

**Salvamento:** só no aparelho (`localStorage`, chave `elo_recanto_proto_v1_<uid>`); nada vai para o servidor.

**Qualidade automática:**
- mede 3 s sem limite de FPS e escolhe o nível;
- quadros acima de 200 ms não contam, porque indicam a página em segundo plano;
- baixa um nível depois de 5 s seguidos abaixo de 70% do limite (ignorando leituras abaixo de 5 fps, que também indicam segundo plano).

**Testado no Sandbox (tela de celular):**
- ciclo completo arar → colher → vender;
- troca dos 3 níveis sem erro;
- dia, entardecer e noite;
- ADM e "MODO ADM" escondidos durante o jogo.

- celular em pé (aviso "Gire o celular") e deitado (740×360), com o HUD cabendo.

**Não testado:**
- FPS num celular de verdade (o navegador embutido estava em segundo plano e freou o desenho);
- tela cheia e trava de orientação (o navegador embutido recusa tela cheia: "Permissions check failed");
- APK.

## 12. Personagens: Ultimate Modular (Quaternius, CC0)

**Decisão:** base **Ultimate Modular Men** e **Ultimate Modular Women**. A outra opção era o Universal Base Characters, mas a versão grátis dele só traz corpos "super-herói", semirrealistas e sem roupa.

**Como os pacotes vêm:**
- low poly com cores chapadas, **sem texturas**: as cores ficam em materiais com nome (`Skin`, `Hair…`, `Eyebrows`, `Moustache`);
- 11 roupas masculinas e 10 femininas, cada uma em 4 partes (`*_Head`, `*_Body`, `*_Legs`/`*_Pants`, `*_Feet`);
- o **mesmo esqueleto** de 62 ossos para homens e mulheres;
- 24 animações (usamos Idle, Walk, Run, Interact e Wave);
- de 5 a 6 mil triângulos por personagem.

**Arquivos originais** (fora do repositório):
- `Elo-NEW/assets-quaternius/`: zips baixados;
- `Elo-NEW/assets-work/men|women/`: os `.gltf` de "Individual Characters/glTF".

**Preparação:** `npm run recanto:assets` (`scripts/recanto-assets.mjs`) gera `public/recanto/models/`:
- `<m|f>-<roupa>.glb`: sem armas, mochila nem animações, comprimido com meshopt, ~180 KB cada;
- `<m|f>-anims.glb`: só as animações do jogo, ~190 KB;
- roupas incluídas:
  - homens: Farmer, Casual_2, Casual_Hoodie, Suit, Worker, Beach, Adventurer e Punk;
  - mulheres: Casual, Formal, Suit, Worker, Adventurer, Punk, Medieval e Witch;
  - ficaram de fora: King, Swat, Spacesuit e SciFi/Soldier.
- Total ~3,4 MB. Cada jogador baixa só 2 roupas + animações (~550 KB).

**No jogo** (`src/recanto/character-gltf.js`):
- o corpo vem da roupa do avatar e a **cabeça vem do arquivo do cabelo**: a malha é religada ao esqueleto do corpo pelos nomes dos ossos;
- as cores do avatar entram pelos nomes dos materiais. A roupa principal é o material com mais triângulos no `*_Body`; a calça só muda com o avatar antigo, que tem cor de calça;
- a altura é padronizada (1,55);
- animações: parado, andar ou correr (conforme o joystick) e "interagir" nas ações do canteiro;
- o personagem provisório aparece na hora e é trocado quando o modelo termina de carregar. Se o carregamento falhar, o provisório fica.

**Mapa de roupas e cabelos:** chute inicial, a refinar vendo as cabeças lado a lado.

| Avatar | Homem | Mulher |
|---|---|---|
| camiseta / suéter | Casual_2 | Casual |
| moletom | Casual_Hoodie | Casual |
| blazer | Suit | Suit |
| macacão | Farmer | Worker |
| vestido | Casual_2 | Formal |

**Cabeças** (arquivo de onde vem cada cabelo):
- homem: curto → Suit; longo/coque/hijab/turbante → Adventurer; cacheado/black/dreads → Beach; chapéu → Farmer; gorro → Worker;
- mulher: longo → Casual; chanel → Suit; coque → Formal; cacheado/black/dreads/hijab/turbante → Medieval; chapéu → Witch; gorro → Worker; curto → Adventurer.

**Ainda não feito:**
- óculos e barba sobre o modelo novo (o provisório tinha; dá para prender no osso da cabeça);
- cabelos como peças separadas (Blender);
- rosto com expressões.

### Skins temáticas (decisão do usuário, Fase 2)
- As roupas **King, Swat e Spacesuit** (homens) e **SciFi e Soldier** (mulheres) viram **skins compráveis de temas aleatórios**. Os modelos já estão gerados (`m-king`, `m-swat`, `m-spacesuit`, `f-scifi`, `f-soldier`) e aparecem com ★ na vitrine.
- No **guarda-roupa**, quem comprou escolhe se usa a skin inteira ou só algumas partes (cabeça, corpo, pernas, pés), misturando com outras. Exemplo: o corpo da skin com a cara de outro personagem.
  - Isso já funciona por baixo: as partes de qualquer roupa do mesmo corpo encaixam no mesmo esqueleto.
- A definir na Fase 2: preço (moeda da fazenda ou Elo Coins) e como funciona o "tema aleatório" (caixa surpresa? rotação semanal na loja?).

### Vitrine do ADM
Engrenagem → **Vitrine**: mostra as skins da loja no personagem, um grupo por vez (homens em cima, mulheres embaixo).
- **Próximo grupo** percorre as categorias; ★ marca o que está à venda na semana.
- O outro botão alterna entre corpo inteiro, cabeças dos homens e cabeças das mulheres. Arrastar para os lados percorre a fila.

## 13. Teste no celular (sem publicar)
O login do Google só aceita `localhost`, então o celular abre o build local pelo cabo USB:
1. `npm run build` e o servidor **elo-preview** (porta 4173, serve o `dist/`).
2. No celular, ative as **Opções do desenvolvedor → Depuração USB**, ligue o cabo e aceite "Permitir depuração USB".
3. `adb reverse tcp:4173 tcp:4173` (o `adb` fica em `Desktop/android-sdk/platform-tools`).
4. No Chrome do celular, abra **http://localhost:4173**, entre com a conta de ADM e abra o Recanto pela Home.

## 14. Fase 1: a fazenda (feita)

**Mapa** (unidades = quadrados):
- campo de **12×8** (x −2 a 9, z 0 a 7) com cerca e porteira na frente;
- casa (−7, −5);
- **poço** (−4,6; 3,5), onde se enche o regador;
- **loja de sementes** (celeiro pequeno em −9,6; 6,4);
- **caixa de venda** (10,8; 2);
- portal (11, −5);
- de enfeite: moinho, silo, caixa-d'água e celeiro;
- caminhos de terra;
- árvores nas bordas e arbustos, flores e pedras espalhados.

Os modelos repetidos são instanciados.

**Culturas** (`shared/recanto.js`, tempo real; no Sandbox, ×60):

| Cultura | Estações | Cresce em | Semente | Venda | Energia ao comer |
|---|---|---|---|---|---|
| Alface 🥬 | Primavera, Inverno | 1 h | 10 | 25 | 8 |
| Cenoura 🥕 | Primavera, Outono | 2 h | 15 | 40 | 12 |
| Tomate 🍅 | Verão | 4 h | 25 | 70 | 15 |
| Milho 🌽 | Verão, Outono | 6 h | 30 | 95 | 18 |
| Melancia 🍉 | Verão | 10 h | 50 | 180 | 30 |
| Beterraba 🟣 | Outono, Inverno | 3 h | 20 | 55 | 12 |
| Abóbora 🎃 | Outono | 12 h | 60 | 220 | 30 |
| Cogumelo 🍄 | Inverno | 5 h | 35 | 110 | 20 |

- A loja vende só as sementes da estação. O que já foi plantado continua crescendo quando a estação muda.
- O modelo 3D passa pelos estágios 1 a 4 (0–25–60–100%). Planta pronta ganha uma estrelinha amarela.

**Ciclo:**
- **Arar** gasta 3 de energia.
- **Plantar** usa a semente escolhida na barra ou a primeira que houver.
- **Regar** gasta 1 de água e 1 de energia; o crescimento começa na rega.
- **Colher** é sem custo.
- **Vender** na caixa vende toda a colheita.
- **Comer:** com a comida escolhida, fora do campo.

**Energia:**
- até 100;
- recarrega em 2 h, ou ×60 no Sandbox;
- comer devolve a energia da tabela.

**Regador:** 20 regas, enche no poço.

**Barra de itens:** regador, sementes e colheita. Tocar escolhe o item; teclas 1 a 9 no computador.

**Início:** 150 moedas e 6 sementes da cultura mais barata da estação.

**Save:**
- `src/recanto/farm-state.js`: no aparelho (`elo_recanto_v2_<uid>`) e em **`userProfiles/{uid}/recanto/state`**;
- carrega o mais recente dos dois;
- grava na nuvem a cada ~4 s de mudança, ao sair e ao esconder o app;
- as Rules (nas V37) deixam só o dono ler e gravar, com formato e limites (teste "Recanto" nas Rules, 23/23);
- com as Rules de produção atuais, só a conta de ADM grava na nuvem; os outros ficam salvos no aparelho, e a engrenagem avisa.

**Pulo:**
- o boneco **estica ao subir e achata ao pousar**;
- dobrar as pernas não funciona nesse esqueleto: os pés são controlados à parte e a malha esticava.

**Testes no Sandbox** (engrenagem):
- Tempo ×60;
- Avançar 5 min;
- +200 moedas;
- Vitrine;
- Refazer personagem;
- Recomeçar fazenda.

**Testado no Sandbox:**
- arar, plantar, regar, colher;
- vender (+25 por alface);
- loja (só sementes do inverno; comprar 5 beterrabas);
- comer (+8);
- recarregar a página mantém tudo;
- beterraba crescida no campo;
- 60 fps no nível Alto com o painel em primeiro plano.

**Arquivos novos:**
- `src/recanto/farm-state.js`;
- `src/recanto/world-assets.js`;
- `scripts/recanto-world-assets.mjs` para culturas e móveis. Para o cenário atual, veja §28.29.

## 15. Fase 2, bloco A: polimento

Ordem combinada: primeiro o polimento (A), depois o câmbio (B), o guarda-roupa com as skins (C) e o portal com as visitas (D).

### A1. Som e música (`src/recanto/audio.js`)
- Tudo é **gerado no navegador** (Web Audio): nenhum arquivo de som para baixar nem licença para conferir.
- **Efeitos** por ação, com no máximo um som igual a cada 45 ms:

  | Ação | Efeitos |
  |---|---|
  | Campo | arar, plantar, regar, colher |
  | Água e venda | encher o regador, vender, moedas chegando ao contador |
  | Loja e comida | comprar, comer |
  | Movimento | pular, pousar, passos (a cada ~0,6 de distância) |
  | Interface | escolher item, abrir e fechar menus, ação bloqueada, portal |
- **Música ambiente generativa:**
  - caixinha de música (pentatônica) sobre acordes suaves;
  - de dia: Dó–Lá m–Fá–Sol, com passarinhos;
  - à noite: mais lenta e grave, Lá m–Fá–Dó–Mi m, com grilos.
- **Controles:**
  - botão de som no HUD (mudo);
  - na engrenagem, volume da música e dos efeitos;
  - tudo salvo no aparelho (`elo_recanto_audio_v1`).
- **Quando toca:**
  - o áudio só liga no primeiro toque ou tecla, por regra dos navegadores;
  - pausa com o app em segundo plano ou com o celular em pé;
  - fecha ao sair do jogo.

### A2. Retorno das ações (`src/recanto/hud-fx.js`)
- **Números que sobem** do ponto da ação, em HTML por cima do canvas:

  | Ação | Número | Cor |
  |---|---|---|
  | Arar | −3 ⚡ | discreto |
  | Regar | 💧 restantes | azul |
  | Plantar | 🌱 | branco |
  | Colher | +1 🥕 | branco |
  | Vender | +N 🪙 | dourado |
  | Comer | +N ⚡ | verde |
  | Encher o regador | 💧 20/20 | azul |
- **Emojis que voam** até o HUD em arco:
  - a colheita vai para o espaço dela na barra;
  - as moedas vão para o contador, até 6, cada uma com som;
  - a energia vai para a barra de energia;
  - o destino dá um pulinho quando recebe.
- **Contador de moedas** rola até o valor novo depois que as moedas chegam.
- **Câmera** treme de leve ao arar.
- **Ação bloqueada** (sem energia, sem água, sem sementes): o rótulo treme e toca um som de erro.
- **Avisos no chão** (anel pulsando + setinha girando):
  - dourado na caixa de venda quando há colheita;
  - azul no poço quando o regador está vazio;
  - somem quando a pessoa chega perto.

### A3. Pedidos do dia
- **3 pedidos por dia real**, gerados em `shared/recanto.js` (`recantoDailyOrders(dia)`):
  - o sorteio usa o dia como semente, então são os mesmos para todo mundo e o casal recebe os mesmos;
  - viram à meia-noite de Brasília (`recantoOrderDay`).
- **Tipos:**

  | Pedido | Meta | Pagamento |
  |---|---|---|
  | Colher uma cultura da estação que cresce em até 5 h (sempre o 1º) | 6 (1 h), 5 (2 h), 4 (3 h) ou 3 (4–5 h) | metade do valor de venda + 30 |
  | Arar | 5 a 9 quadrados | 25 + 3 por quadrado |
  | Regar | 8 a 14 plantas | 30 + 2 por planta |
  | Vender na caixa | 6 a 10 colheitas | 40 + 4 por colheita |
  | Comer | 2 ou 3 colheitas | 25 + 10 por colheita |

  Os valores são arredondados de 5 em 5, e os outros dois pedidos não se repetem no mesmo dia.
- **No HUD:**
  - botão 📋 com selo de quantos pedidos estão prontos;
  - brilho dourado enquanto há algo para entregar;
  - fica verde quando os três foram entregues.
- **Quando um pedido fica pronto:** aviso, som e pulinho no botão.
- **Na janela de pedidos:** barra de progresso e botão "🪙 N" para entregar.
- **Save:** `daily: { d, p: [3], c: [3] }` (dia, progresso, entregue 0/1). As Rules aceitam só esse formato.
- **Sandbox:** engrenagem → "Outros pedidos" (pula para os pedidos do dia seguinte).
- **Testado no Sandbox:**
  - arar 9 e comer 2 completaram os pedidos certos (selo "2");
  - entregar deu +45 e marcou o pedido;
  - Rules 23/23 com o formato novo.

## 16. Fase 2, bloco B: câmbio por Elo Coins

- **Onde:** balcão com toldo rosa e uma moeda girando em (7,6; −3,6), ao norte da estrada, entre o celeiro e o portal.
- **Regras** (`shared/recanto.js` e `cloudflare-worker/src/recanto.js`, ação `recanto.exchange` na rota `/recanto`):
  - **10 moedas da fazenda = 1 Elo Coin**, de 1 a 50 por troca;
  - **até 50 Elo Coins por dia por pessoa**, com o dia virando à meia-noite de Brasília (`recantoExchangeDay`);
  - **só moeda ganha:** `min(coins, stats.earned − totalFarmCoins já trocadas)` (`recantoExchangeableCoins`). As 150 iniciais e o "+200 moedas" do Sandbox não viram Elo Coins. Essa é a checagem de plausibilidade da §5;
  - só dentro de um Elo, e as Elo Coins vão para `relationships/{id}.users.{uid}.coins`.
- **Transação no Worker:**
  1. lê o Elo, a fazenda e o controle;
  2. confere o limite, o saldo e a moeda ganha;
  3. grava as Elo Coins, as moedas da fazenda (e `updatedAt`) e o controle `userProfiles/{uid}/recanto/exchange`, com:
     - `day` e `today` (o dia e quanto foi trocado nele);
     - `totalEloCoins` e `totalFarmCoins`;
     - `lastCoupleId` e `updatedAt`.
- **Erros:**

  | Código | Quando |
  |---|---|
  | `daily_cap` | Passou do limite do dia (diz quanto ainda dá para trocar) |
  | `insufficient_farm_coins` | Não há moedas da fazenda suficientes |
  | `not_earned` | A moeda não foi ganha no jogo |
  | `no_farm` | A fazenda ainda não foi salva na conta |
  | `forbidden` / `not_found` / `invalid_couple` | Problema com o Elo |
  | `invalid_amount` | Valor que não é um número inteiro de 1 a 50 |
- **Rules:**
  - o dono lê o `exchange`, mas não grava (só o "state", como antes);
  - o Worker grava com a conta de serviço.
- **No app** (`game.js`):
  - ao abrir o balcão, lê o controle para mostrar "Hoje x/50" e as moedas trocáveis;
  - antes de trocar, `saver.flush()` manda a fazenda mais nova para a conta;
  - depois da troca, usa as moedas que o Worker devolve.
- **Segurança:** a fazenda é gravada pelo aparelho, então dá para forjar `stats.earned`. O teto de 50 por dia continua sendo a proteção principal: quem trapacear ganha no máximo o mesmo que um jogador dedicado. Se aparecer abuso, dá para validar as colheitas no servidor (§5).
- **Testes:**
  - `cloudflare-worker/test/recanto.emulator.test.mjs` (5 testes): troca na mesma transação, limite e virada do dia, só moeda ganha, recusas;
  - Rules: o dono não grava o `exchange`.

## 17. Fase 2, bloco C: guarda-roupa e loja semanal de skins
> **Atualizado no §28.17 (12/12/2026):** agora são 160 skins, 6 temas por semana, fotos e até 300 skins no save.
> **Atualizado no §28.18 (13/12/2026):** o painel lateral virou uma tela cheia com prévia no personagem.

Decisões do usuário: **moedas da fazenda** e **loja semanal**.
- **Onde (mudou no §18: agora o guarda-roupa é um móvel dentro de casa):** na porta da casa aparecia o botão **Guarda-roupa** (`SPOTS.house`). Abre um painel na lateral (no celular deitado, o personagem continua visível à esquerda) com as abas Loja, Roupas e Rosto:
  - **🛍️ Loja da semana:** a skin à venda nesta semana para o seu corpo, com o preço ou "Faltam 🪙 N"; abaixo, as outras com "volta em N dias". Troca toda **segunda 00:00 de Brasília**, igual para todo mundo (`recantoWeekIndex`, `recantoSkinOffer`, `recantoShopDaysLeft`, `recantoSkinBackInDays` em `shared/recanto.js`);
  - **👕 Guarda-roupa:** "Meu visual" ou uma skin inteira com um toque, e **Misturar partes** (Cabeça, Corpo, Pernas, Pés: Normal ou cada skin comprada).
- **🙂 Rosto:** escolha cor da pele e dos olhos, expressão, boca, sobrancelhas, sardas e bochechas.
- **Skins e preços** (`RECANTO_SKINS`): catálogo com **19 modelos já incluídos** (10 masculinos e 9 femininos), incluindo Rei, Astronauta, Tático, Fazendeiro, Moletom, Construtor, Praiano, Aventureiro, Roqueiro, Festa, Medieval e Bruxa. Uma oferta por corpo entra por semana; a rotação repete após 10 semanas para homens e 9 para mulheres.
- **Ao comprar:** desconta as moedas, já veste a skin inteira, o personagem acena.
- **Personagem por partes** (`character-gltf.js`): `look.wear = { head, body, legs, feet }`, cada uma `''` (roupa do avatar) ou o id da skin. As partes vêm do arquivo da skin e são religadas ao mesmo esqueleto (o mesmo truque da cabeça). Peças de skin ficam com as cores originais; pele e cabelo seguem o avatar.
- **Save:** `skins` (ids comprados) no `userProfiles/{uid}/recanto/state`; `look.wear` limpo ao carregar (`cleanWear`: só skins compradas e do mesmo corpo). Rules permitem até 20 skins, suficiente para o catálogo completo. Como o resto da fazenda, é gravado pelo aparelho (moeda do jogo, não Elo Coins).
- **Sandbox:** Configurações → Testes → **Guarda-roupa** abre o painel em qualquer lugar; "+1.000 moedas" ajuda a comprar e "Avançar 1 semana" mostra a próxima oferta (e a próxima estação) sem gravar nada. "Recomeçar fazenda" apaga as skins.
- **Testado no Sandbox (812×375):** loja (oferta, faltam moedas, volta em N dias), compra com moedas de teste, vestir inteira, misturar partes (os modelos `m-spacesuit` + cabeça do avatar carregam sem erro). **Falta conferir de perto no celular** como ficou cada mistura.

## 18. Fase 2, bloco C2: casa por dentro, móveis e casas compráveis
Decisões do usuário: a casa é para **entrar**; vista **de cima, sem teto** (como no The Sims); **o guarda-roupa é sempre um móvel** (nada de botão na porta) e precisa ser comprado e colocado para as skins abrirem; **casas compráveis** (maiores) e **móveis** para mobiliar.
- **Entrar:** na porta da casa o botão vira **"Entrar em casa"**. Dentro, a câmera fica mais alta (`HOUSE_CAMERA`), as paredes do lado da câmera baixam (e as de dentro, quando ficam entre a câmera e o personagem), o resto da fazenda some e a luz fica fixa (não depende da hora). Sai andando pela porta (ela "puxa" o personagem para o meio) ou com **"Sair de casa"**.
- **Onde fica:** `src/recanto/house.js` (fachada, interior, piso quadriculado, modo decorar, catálogo). O interior fica longe da fazenda (`HOUSE_ORIGIN`, z = 220). Catálogo e regras em `shared/recanto-house.js`.
- **Casas** (`RECANTO_HOUSES`), pagas com moedas da fazenda; casa comprada é para sempre (dá para voltar a uma menor):

  | Casa | Cômodos | Tamanho | Preço |
  |---|---|---|---|
  | 🏡 Casinha | 1 | 6×5 m | grátis |
  | 🛖 Chalé | sala + quarto | 9×6 m | 🪙 5.000 |
  | 🏠 Casa de campo | sala, cozinha, quarto, banheiro | 12×9 m | 🪙 15.000 |
  | 🏰 Casarão | sala grande, cozinha, 2 quartos, banheiro | 15×11 m | 🪙 40.000 |

  Cada uma tem cômodos com piso próprio (madeira, rosa, lilás, cerâmica, azulejo), janelas nas paredes de fora e uma **fachada** diferente na fazenda (tamanho, cores, chaminé, 2º andar no Casarão). Ao trocar, os móveis que não cabem vão para **Guardados**.
- **Móveis** (`RECANTO_FURNITURE`; desde a §28.39, feitos no Blender): 44 em 6 categorias (Quarto, Sala, Cozinha, Banheiro, Decoração, Luz), de 🪙 80 a 🪙 2.500, dos pacotes Ultimate House Interior e Furniture Pack (Quaternius, CC0) → `public/recanto/models/interior.glb` (482 KB, carregado em segundo plano depois da fazenda). Gerar de novo: extrair as pastas OBJ dos dois zips em `../assets-work/interior` e rodar `node scripts/recanto-world-assets.mjs ../assets-work interior`.
- **Decorar** (botão rosa dentro de casa): piso quadriculado de 0,5 m; cada móvel ocupa um retângulo (medido do modelo) e gira de 90 em 90°.
  - **Móveis**: comprar já entra no modo colocar; **toque no piso** para escolher o lugar (verde cabe, vermelho não), **Girar**, **Colocar**;
  - toque num móvel colocado: **Mover**, **Girar**, **Guardar**; **Guardados** lista o que está guardado para colocar de novo;
  - não pode: atravessar parede, ficar na frente da porta ou de um vão entre cômodos, nem em cima de outro móvel (tapetes podem ficar por baixo dos móveis);
  - até 80 móveis colocados.
- **Guarda-roupa:** móvel de 🪙 1.500 (1 por casa). Perto dele aparece **"Guarda-roupa"**, que abre a loja semanal de skins e o vestir (§17). Sem ele, não há como trocar de roupa.
- **Save:** `house: { m, hs, it: [{ i, x, z, r }], st: { id: n } }` (casa atual, casas compradas, móveis colocados com quadradinho e giro, guardados). `cleanHouse` limpa ao carregar. Rules: `house` é um mapa só com essas chaves, `it` até 80, `hs` até 10, `st` até 64 (teste nas Rules, 26/26).
- **Sandbox:** Configurações → Testes → **Entrar na casa** (de qualquer lugar) e "+1.000 moedas".
- **Testado no Sandbox (812×375):** entrar, comprar e colocar guarda-roupa/poltrona/cama com toque no piso, abrir o guarda-roupa perto dele, sair andando pela porta, comprar a Casa de campo (fachada e cômodos novos), voltar para a Casinha. **Falta ver no celular** (toque de verdade, desempenho).
- **Próximos (ideias, não aprovadas):** cama recuperar energia, geladeira guardar colheita, cores de parede e piso, mais móveis, visitas do parceiro à casa (bloco D).

## 19. Mapa maior e mais bonito
Pedido do usuário: "deixe o mapa um pouco maior e mais bonito". Sem modelos novos (só os pacotes que já estavam no jogo).
- **Área andável** de ±17 para **±23** (`WORLD_HALF` em `src/recanto/scenery.js`); a estrada principal vai de ponta a ponta.
- **Lugares novos** (`scenery.js`), cada um com caminho até a estrada:
  - **lago** (oeste-sul): água com brilho leve, areia, vitórias-régias, píer, banco, taboas e flores na beira;
  - **cercado com galinheiro** (oeste) e fardos de feno, porteira virada para o caminho do lago;
  - **pomar** com 9 árvores em fileiras (leste-sul);
  - **celeiro aberto** (leste-norte);
  - **6 postes** na estrada que acendem à noite.
- **Mais natureza:** árvores da borda 46 → 74, árvores soltas 6 → 10, arbustos 34 → 56, flores 44 → 96, pedras 10 → 16, pedrinhas 20 → 32, tufos de grama 420 → 720 (todos instanciados).
- **Testado no Sandbox (812×375):** lago e cercado de dia e de noite, sem erros. **Falta medir o fps no celular** (o Infinix dava 50–60 fps no Alto antes do mapa crescer).

## 20. Fase 2, bloco C3: casa no mapa, plantação que cresce, adubo, terrenos e construções
Pedido do usuário: entrar na casa sem trocar de mapa; celeiro e o resto comprados; começar com plantação 3×3 e ir expandindo; adubo; comprar terreno e depois casa (ou outra plantação), podendo ter 2 casas.
- **Casa no mesmo mapa** (`src/recanto/house.js`, `createHouses`): cada casa fica de pé no seu terreno. Ao passar pela porta, o **telhado some** e as **paredes do lado da câmera baixam**; a câmera sobe um pouco (troca suave). O mundo, a neve, o céu e a hora continuam. À noite acende uma luz dentro. Não existe mais "teletransporte".
- **Plantação começa 3×3** (`shared/recanto-farm.js`, `FIELD_LEVELS`): placa **"PLANTAÇÃO"** perto da porteira expande em 6 níveis: 4×4 🪙 150, 5×5 🪙 400, 6×6 🪙 800, 8×6 🪙 1.500, 10×7 🪙 2.500 e 12×8 🪙 4.000. A cerca anda junto (`src/recanto/estate.js`). Saves antigos com mais de 9 quadrados ficam com a plantação toda.
- **Adubo 🧪** (loja de sementes, 🪙 12, de 1 ou 5): num pé já regado aparece **"Adubar"**; ele cresce **2× mais rápido** até a colheita (`f: 1` no quadrado).
- **Terrenos** (`RECANTO_PLOTS`): **Terreno de casa** (já é seu, com a Casinha), **Terreno do sul** 🪙 6.000 (12×10 m) e **Terreno do leste** 🪙 9.000 (10×10 m). Estacas e placa "À VENDA"; depois de comprar, a placa vira "TERRENO · Construir aqui" e oferece **uma casa** (as que cabem no terreno, do preço normal) **ou uma plantação** cercada (10×8 🪙 2.500 / 8×8 🪙 2.000). Dá para ter até 3 casas, cada uma com seus móveis; os Guardados valem para todas.
- **Construções** (`RECANTO_BUILDINGS`), cada uma com terreno marcado e placa no lugar: Galinheiro 🪙 5.000, Celeiro 🪙 8.000, Silo 🪙 3.000, Moinho 🪙 6.000, Caixa d'água 🪙 2.500, Galpão 🪙 4.000. **Por enquanto são enfeite** (a placa diz o que farão nos próximos blocos). Saíram do cenário fixo.
- **Dinheiro no começo:** só a plantação (venda na caixa e pedidos do dia). O save novo começa com 🪙 150 (o preço do 4×4).
- **Save:** `field` (nível 0–6), `plots: { p1: { k: 'house', m, hs, it } | { k: 'field' } | { k: '' } }`, `furn` (guardados), `builds` (ids). O `house` antigo vira `plots.p1` ao carregar. Até 260 quadrados plantados. **Rules:** aceitam essas chaves (`field` 0–10, `plots` ≤ 6, `furn` ≤ 64, `builds` ≤ 20, `tiles` ≤ 260), com teste (Rules 26/26). Enquanto as Rules novas não forem publicadas, o save do Recanto fica só no aparelho.
- **Testado no Sandbox (812×375):** entrar e sair pela porta (telhado some, mundo com neve continua), plantação 3×3 → 4×4, arar/plantar/regar/adubar, comprar o Terreno do sul e construir uma Casinha nele, construir o Silo. **Falta ver no celular.**

### Próximos blocos (desenho para aprovar, ainda não programados)
- **C4 · Ferramentas:** feito, ver §22. Ficou para depois: mochila e energia máxima maior.
- **C5 · Animais:** feito, ver §21. Fica para depois: ração feita no **Moinho**, feno no **Silo**, bebedouro pela **Caixa d'água**.
- **C6 · Máquinas:** feito, ver §23. Ficou para depois: geleia/conserva da colheita e cozinhar na casa.
- Depois: pesca no lago, cozinhar para recuperar energia, visitas do parceiro (bloco D).

## 21. Fase 2, bloco C5: animais
Escolhido pelo usuário depois do C3 ("C5 animais").
- **Modelos:** vaca e alpaca do *Ultimate Animated Animals* (Quaternius, CC0, já baixado em `assets-quaternius/`), com as animações Idle, Walk, Eating e Idle_HitReact1 → `public/recanto/models/animal-cow.glb` (221 KB) e `animal-alpaca.glb` (180 KB), carregados só quando o animal existe. Gerar de novo: extrair a pasta glTF do zip em `../assets-work/animals` e rodar `node scripts/recanto-animals.mjs ../assets-work/animals`. O pacote não tem galinha, ovelha nem porco: a **galinha é feita no código** (formas simples, anda balançando, bica o chão e bate as asas no carinho) e a lã vem da **alpaca**. **Desde 13/12/2026 os três vêm do Blender (§28.34).**
- **Onde ficam** (`RECANTO_ANIMAL_AREAS` em `shared/recanto-animals.js`): galinhas no cercado do **Galinheiro**; vacas e alpacas num **pasto cercado ao lado do Celeiro** (nordeste, com feno e cocho), que aparece quando o celeiro é construído. O **Moinho** mudou para o oeste (-16, -15,5) para dar lugar ao pasto. Os animais passeiam, comem, param e olham para a pessoa quando ela chega perto; vaca e alpaca têm colisão.
- **Comprar:** a placa de cada construção abre a janela com os animais, a lista dos seus (♥ e situação) e a ração:
  - 🐔 Galinha 🪙 400 (até 6): 🥚 Ovo a cada 2 h, come 1 🌾, vende 🪙 45, comer dá +12 ⚡;
  - 🐄 Vaca 🪙 2.500 (até 4): 🥛 Leite a cada 4 h, come 2 🌾, vende 🪙 150, beber dá +20 ⚡;
  - 🦙 Alpaca 🪙 3.200 (até 4): 🧶 Lã a cada 6 h, come 2 🌾, vende 🪙 240.
  - 🌾 **Ração** 🪙 6 (na janela do animal e na loja de sementes, depois de ter galinheiro ou celeiro).
- **Cuidar** (perto do animal, o botão de ação troca sozinho): **Coletar** (produto pronto, balão pulando em cima) → **Dar ração** (com fome, balão 🌾) → **Carinho 💗** (1 por dia, sobe 1 ♥ até 5). Cada dia sem carinho, depois do primeiro, desce 1 ♥ (dia = 00:00 de Brasília).
- **Produto dourado ✨:** chance de ♥ × 10% (50% com 5 ♥); vale o dobro e dá mais energia. Fica na barra com fundo dourado.
- **Venda:** a caixa de venda aceita colheita e produtos juntos.
- **Save:** `animals: [{ s, n, h, f, p }]` (espécie, nome, ♥, hora da ração, dia do último carinho); produtos no inventário como `prod:egg`, `prod:milk_gold` etc.; ração `item:racao`. **Rules:** `animals` lista até 20 (teste nas Rules, 26/26).
- **Testado no Sandbox (812×375):** construir galinheiro e celeiro, comprar galinha, vaca e alpaca, dar ração, carinho, coletar (saiu lã dourada), ver os três andando. **Falta ver no celular** (fps com os animais animados).

## 22. Fase 2, bloco C4: ferramentas que melhoram
Escolhido pelo usuário depois do C5 ("C4 ferramentas").
- **Onde:** **bancada de ferramentas** na frente do **Celeiro aberto** (galpão, 🪙 4.000), com placa "FERRAMENTAS" (`src/recanto/tools.js`). A janela mostra o nível atual e o próximo de cada ferramenta.
- **Ferramentas** (`shared/recanto-tools.js`):
  - ⛏️ **Enxada:** de madeira (1 quadrado, 3 ⚡) → de ferro 🪙 1.500 (3 em linha, 2 ⚡ cada) → de ouro 🪙 6.000 (3×3, 1,5 ⚡ cada);
  - 🚿 **Regador:** pequeno (1 quadrado, 20 💧) → médio 🪙 1.200 (3 em linha, 40 💧) → grande 🪙 5.000 (3×3, 80 💧);
  - 🌱 **Semeadeira:** na mão (1) → de empurrar 🪙 2.500 (3×3, gasta 1 semente por quadrado);
  - 🌾 **Foice:** na mão (1) → afiada 🪙 2.000 (colhe 3×3 o que estiver pronto).
- **Como age:** a área é contada a partir do quadrado mirado. "3 em linha" segue para onde a pessoa olha; "3×3" é em volta. Só entram os quadrados da área que estão no mesmo ponto do mirado (ex.: arar só os sem arar, regar só os plantados sem água), limitados pela energia, água e sementes que a pessoa tem. O botão mostra quantos (ex.: "Arar ×9"), e os outros quadrados da área ficam marcados no chão com a cor da ação. Pedidos do dia contam cada quadrado.
- **Save:** `tools: { hoe, can, seeder, sickle }` (nível; sem a chave = 0). A água vai até 80. **Rules:** `tools` mapa até 8 e `water` até 80 (teste nas Rules, 26/26).
- **Testado no Sandbox (812×375):** construir o Celeiro aberto, comprar enxada de ouro, regador médio e foice afiada, arar 3×3 (×9), regar em linha, colher 3×3 (×9), marcação da área no chão. **Falta ver no celular.**

## 23. Fase 2, bloco C6: máquinas
Escolhido pelo usuário depois do C4 ("Sim, C6 máquinas").
- **Oficina** (`src/recanto/machines.js`, dados em `shared/recanto-machines.js`): 3 lugares com piso de tábuas ao sul da estrada, perto da caixa de venda, e a placa **"OFICINA"**, que abre a janela de comprar máquinas. As máquinas são feitas de formas simples e se mexem enquanto trabalham.
- **Máquinas** (um lote por vez, até 5 receitas de uma vez; perto dela: **Colocar** → espera → **Retirar**):
  - 🥣 **Batedeira** 🪙 1.800: 2 🥚 → 1 🫙 Maionese (vende 🪙 140, dá +10 ⚡) em 1 h;
  - 🧀 **Queijeira** 🪙 3.000: 1 🥛 → 1 🧀 Queijo (vende 🪙 380, dá +25 ⚡) em 3 h;
  - 🧵 **Tear** 🪙 4.500: 1 🧶 → 1 🧣 Tecido (vende 🪙 620) em 4 h.
  - Produto **dourado** entra e sai dourado (vale o dobro). Primeiro vão os normais, depois os dourados.
- **Moinho** (a construção de 🪙 6.000 agora funciona): 1 colheita → 4 🌾 ração, até 10 de uma vez, em 20 min. Usa a colheita escolhida na barra ou, sem escolha, a mais barata que a pessoa tem.
- **Balão** em cima da máquina: ⏳ trabalhando, o produto pulando quando está pronto.
- **Mapa:** o **Silo** foi para o leste do caminho (20,5; 7) para não tapar a oficina.
- **Save:** `machines: { id: { n, g, s, k } }` (lotes, quantos dourados, hora de início, colheita do moinho). **Rules:** `machines` mapa até 8 (teste nas Rules, 26/26).
- **Testado no Sandbox (812×375):** comprar as 3 máquinas, colocar 4 leites (1 dourado) e retirar 3 queijos + 1 queijo dourado, colocar ovos na batedeira, construir o moinho e moer 9 alfaces em 36 rações. **Falta ver no celular.**

## 24. Fase 2, bloco D: portal e visitas (feito: D1 §25, D2 §26, D3 §27)
Base: §4 (o que o visitante pode e não pode) e §5 (o Worker faz o que mexe na fazenda de outra pessoa). Visitas **assíncronas**: o dono não precisa estar online. Os dois juntos ao mesmo tempo continua na Fase 5.

### Como é a visita
- **Portal** (11, −5): acende quando a pessoa está num Elo e o parceiro já abriu o Recanto. Placa ao lado: "Fazenda de Fulano · visitou você há 2 h". Sem Elo, ou se o parceiro nunca jogou: fica apagado, com "Seu amor ainda não abriu o Recanto".
- **Entrar:** tocar no portal → tela de transição (brilho rosa) → o jogo carrega a fazenda do parceiro **como ela está** (plantação, casas e móveis, animais, construções, oficina, estação e hora). Você entra com o seu personagem.
- **O dono aparece** como um personagem parado na porta da casa dele (o visual dele, acenando quando você chega perto).
- **Faixa no topo:** "Visitando a fazenda de Fulano 💗 · Voltar pelo portal". O portal dele leva de volta para a sua fazenda.
- **Só olhar e ajudar:** dá para andar, entrar nas casas e ver os móveis. Não dá para arar, plantar, colher, vender, comprar, decorar, usar máquinas nem o guarda-roupa (o botão mostra "Só o dono pode").

### O que o visitante pode fazer (limites por dia, por visitante)
| Ação | Efeito na fazenda do dono | Limite |
|---|---|---|
| **Regar com carinho** 💧💗 (plantas plantadas sem água) | regada, e cresce **25% mais rápido** até a colheita (marca 💗 no quadrado) | 30 quadrados |
| **Carinho nos animais** | conta como o carinho do dia (+1 ♥) se o dono ainda não fez | 1 por animal |
| **Deixar presente** 🎁 (colheita, produto ou ração do seu inventário) | vai para a **caixa de correio** do dono | 5 presentes, até 10 unidades cada |
| **Deixar bilhete** ✉️ (até 120 letras) | aparece na **placa de recados** perto da casa do dono | 3 por dia |
O regador do visitante não gasta a água dele (o "carinho" é o regador do dono, que fica na fazenda).

### O que o dono vê
- **Caixa de correio** (nova, ao lado da casa): bandeirinha levantada quando tem presente; "Abrir correio" leva tudo para o inventário, com o nome de quem mandou.
- **Placa de recados:** mostra o último bilhete; tocar abre a lista dos últimos 10.
- **Quadrados regados com carinho** com um coraçãozinho; os animais com o ♥ a mais.
- **Notificação** quando a visita acaba: "Fulano visitou sua fazenda 💗 regou 12 plantas, fez carinho em 3 animais e deixou 2 presentes". Tipo novo `recanto_visit` na tabela de preferências (app e Worker), dá para desligar.

### Como funciona por baixo (para não perder nada)
- **Ler a fazenda do parceiro:** Rules liberam **só leitura** de `userProfiles/{uid}/recanto/state` para quem é do mesmo Elo que `uid` (Elo atual da pessoa, pelo `coupleId` do perfil, como já é feito no cartão social).
- **Gravar:** o visitante **nunca** grava no `state` do dono (o jogo do dono regrava o documento inteiro e apagaria a mudança). Tudo vai para outro documento, `userProfiles/{dono}/recanto/visits`, que **só o Worker grava**:
  - `items: [{ seq, at, from, type: 'water'|'pet'|'gift'|'note', ... }]` (os últimos 100);
  - os contadores do dia ficam em `recanto/visitlog` (também só o Worker).
- **Worker** (`/recanto`): `recanto.visit` recebe um lote (regas, carinhos, presentes, bilhete). Confere: quem chama e o dono são do mesmo Elo; os quadrados estão plantados e sem água no `state` do dono; os animais existem; os limites do dia. `recanto.visit.end` manda a notificação com o resumo. O app manda o lote a cada ~10 s e ao sair, para não perder se fechar no meio.
- **O jogo do dono aplica** as visitas ao abrir e enquanto joga (escuta o documento `visits`): rega os quadrados que ainda estão do mesmo jeito, soma os ♥, guarda os presentes no correio. Guarda o último `seq` aplicado no próprio save (`visitSeq`), então nada é aplicado duas vezes e ninguém precisa apagar a lista.
- **Presentes:** o visitante perde os itens no próprio save na hora (é o jogo dele). O Worker não consegue conferir o inventário do visitante, por isso o limite do dia. São só moedas da fazenda (sem Elo Coins), então o risco é baixo.

### Partes (cada uma testada e com commit)
1. **D1 · Portal e visita só de olhar:** Rules de leitura (com teste), portal aceso, transição, carregar e mostrar a fazenda do parceiro, o dono parado na porta, faixa e voltar. Nada grava.
2. **D2 · Ajudar:** Worker `recanto.visit` (com testes no emulador), regar com carinho e carinho nos animais, o jogo do dono aplicando as visitas.
3. **D3 · Presentes e recados:** caixa de correio, placa de recados, presentes e bilhetes, notificação `recanto_visit`.

### Para decidir
- **Teste sem parceiro:** no Sandbox de ADM, um botão "Visitar uma fazenda de teste" que abre uma fazenda falsa (sem gravar nada), para testar sem precisar de outra conta. Proposto: sim.
- **Visitar Elos amigos** (não só o parceiro): fica para a Fase 5, junto com jogar ao mesmo tempo. Proposto: depois.
- **Funciona de verdade só depois do deploy** do Worker e das Rules (como o câmbio). Até lá, D2 e D3 são testados no emulador e no Sandbox com a fazenda de teste.

## 25. Fase 2, bloco D1: portal novo e visita só de olhar
Pedido do usuário junto com o D1: o portal estava feio; queria uma animação bonita e, na troca de mundo, o **fio vermelho (aka-ito)** puxando um para perto do outro.
- **Portal novo** (`src/recanto/portal.js`): base de pedra com degrau, aro claro em pé enrolado num fio vermelho em espiral com laço em cima, miolo em redemoinho rosa (shader simples), corações que sobem e luz rosa. Apagado (cinza e parado) quando não dá para visitar; aceso quando a fazenda do outro existe. Brilha mais à noite.
- **Ação do portal:** na sua fazenda, "Visitar Fulano 💗" (aceso) ou "Fulano ainda não abriu o Recanto" / "Entre num Elo para visitar" (apagado). Na visita, "Voltar para casa 💗".
- **Transição** (`src/recanto/travel.js`): o fio vermelho sai da mão do personagem até o portal e o puxa para dentro (ele encolhe no caminho). A tela fica rosa com **dois corações com os nomes**, ligados por um fio frouxo que vai se esticando; quando a fazenda nova carrega, os corações se encontram, soltam faíscas e um clarão abre o outro mundo. Respeita "reduzir movimento".
- **Visita** (`src/recanto/visit.js` + modo `visit` no `game.js`): lê `userProfiles/{parceiro}/recanto/state` na hora (até 4 s; se falhar, volta para casa com aviso) e abre a fazenda como ela está: plantação, casas e móveis, animais, construções e máquinas. Você chega na frente do portal com o seu personagem.
  - **Nada é gravado:** o save da visita é uma cópia e o salvamento é desligado.
  - **Dono na porta:** o personagem do dono fica ao lado da porta da casa, vira para você quando chega perto e **acena** ("Fulano 👋").
  - **Faixa no topo:** "Visitando a fazenda de Fulano 💗 · Regue, faça carinho ou deixe um presente". Moedas, energia, barra de itens e o botão de decorar somem, e voltam quando o par está na mesma fazenda (§28.52). Os pedidos ficam sempre escondidos.
  - **Pode:** andar, pular, entrar e sair das casas, voltar pelo portal. **Não pode** (botão mostra "Só o dono pode 💗"): arar, plantar, regar, colher, vender, comprar, máquinas, animais, guarda-roupa. Os botões de teste que mexem no save ficam desligados.
- **Voltar:** pelo portal, com a mesma transição; você chega na frente do portal da sua fazenda. O modo tela cheia não sai na troca.
- **Teste sem parceiro (ADM):** Configurações → Testes → **"Visitar fazenda de teste"** abre a fazenda da "Lia (teste)" (plantação cheia, chalé, galinheiro, celeiro, moinho, 4 animais, máquinas), que não existe em lugar nenhum.
- **Rules:** quem é do mesmo Elo (pelo `coupleId` do perfil, como no cartão social) pode **ler** `recanto/state` do parceiro. Gravar continua só o dono; o `recanto/exchange` continua privado. Teste novo nas Rules (27/27).
- **Testado no Sandbox (812×375):** portal apagado com "Parceiro ainda não abriu o Recanto" (o parceiro de teste não tem fazenda), viagem com o fio, chegada na fazenda de teste com a faixa, dono acenando na porta, "Entrar na casa" liberado, plantação bloqueada (moedas e quadrado sem mudar), volta pelo portal com a fazenda própria intacta, sair do jogo no meio da visita. **Falta:** ver no celular e a visita de verdade entre duas contas (só depois de publicar as Rules).

## 26. Fase 2, bloco D2: ajudar na visita
Escolhido pelo usuário depois do D1 ("Sim, D2"). Regras em `shared/recanto-visits.js` (jogo e Worker usam as mesmas).
- **Regar com carinho 💧💗:** na fazenda do parceiro, uma planta plantada e sem água mostra "Regar com carinho". Não gasta a água de ninguém. A planta fica regada e cresce **25% mais rápido** até a colheita (soma com o adubo). Um **coraçãozinho rosa** fica no quadrado até colher. Até **30 por dia**.
- **Carinho nos animais:** perto de um animal que ainda não ganhou carinho hoje, "Carinho em Mimosa 💗" (+1 ♥, o bicho reage). Se o dono já fez, aparece "já ganhou carinho hoje". Até 20 por dia (na prática, um por animal).
- O resto continua "Só o dono pode 💗"; perto de uma planta crescendo aparece quanto falta (só informação).
- **Como chega no dono:**
  - quem visita vê a ajuda na hora; o jogo junta tudo e manda para o Worker (`recanto.visit`) a cada 10 s e ao sair (pelo portal ou fechando). Se falhar, tenta de novo no próximo lote;
  - o **Worker** confere que os dois são do mesmo Elo, que a planta continua sem água e o animal sem carinho hoje (no save do dono na nuvem) e o limite do dia, sem repetir o que já foi feito. Guarda o lote em `userProfiles/{dono}/recanto/visits` (`{ seq, items: [{ seq, at, from, name, w: [{k, c}], p: [{n, s}]}] }`, últimos 50) e os contadores do dia em `recanto/visitlog`. **Não mexe no save do dono**;
  - o **jogo do dono** escuta `recanto/visits` (ao abrir e enquanto joga) e aplica os lotes novos: rega só se a planta ainda é a mesma e continua sem água, dá o ♥ só se o animal ainda não ganhou carinho naquele dia. Guarda o último lote aplicado em `visitSeq` (nada é aplicado duas vezes) e mostra "💗 Fulano regou 3 plantas com carinho e fez carinho em 2 animais".
- **Fazenda de teste (ADM):** algumas plantas vêm sem água para testar; a ajuda fica só na tela ("Fazenda de teste: a ajuda fica só nesta tela"), nada é enviado.
- **Save:** `visitSeq` e `h: 1` nos quadrados regados com carinho. **Rules:** `visitSeq` inteiro; `visits` e `visitlog` só o Worker grava, o dono lê, o parceiro não lê. Testes: Worker 40/40 (2 novos do `recanto.visit`), Rules 27/27.
- **Testado no Sandbox (812×375):** regar com carinho na fazenda de teste (coração no quadrado), carinho na Mimosa, volta para casa e a ajuda simulada chegando (`__recanto.debugVisits`, só no dev): planta regada com coração, +1 ♥ e o aviso. **Falta:** a visita de verdade entre duas contas (precisa publicar Worker e Rules) e ver no celular.

## 27. Fase 2, bloco D3: presentes, bilhetes e aviso de visita
Escolhido pelo usuário depois do D2 ("Sim, D3").
- **Caixa de correio e placa de recados** (`src/recanto/mailbox.js`): à esquerda da porta da casa principal (o dono, na visita, fica à direita). A caixa é rosa, com uma **bandeirinha que sobe** quando tem presente; a placa de madeira mostra até 3 bilhetinhos presos.
- **Quem visita:**
  - na caixa, **"Deixar presente 🎁"**: escolhe do **próprio inventário** (colheita, produto, dourado também, ração ou adubo) e a quantidade, até 10. Sai do inventário na hora; se o Worker recusar (limite do dia) ou não der para enviar até o fim da visita, **volta**;
  - na placa, **"Deixar bilhete ✉️"**: até 120 letras ("Prender na placa 📌"). Depois do limite, "Ler recados";
  - limites por dia: **5 presentes** e **3 bilhetes**.
- **Dono:**
  - "**Abrir correio 📬 (n)**": tudo vai para o inventário, os emojis voam para a barra e aparece "Presentes de Fulano 💗". Com a caixa cheia (30), o presente vai direto para o inventário;
  - "**Ler recados 📌 (n)**": os últimos 10 bilhetes, com nome e "há 2 min";
  - o aviso ao chegar a ajuda agora inclui "deixou 2 presentes e escreveu 1 bilhete".
- **Notificação da visita:** quando a visita termina (voltando pelo portal ou fechando o jogo), o dono recebe "🌱 Visita no Recanto · Fulano visitou sua fazenda 💗 regou 3 plantas com carinho, fez carinho em 2 animais e deixou 1 presente". Só conta o que o Worker aceitou, e só vai se fez alguma coisa. Tipo novo `recanto_visit` com a preferência **"🌱 Recanto do Elo"** (dá para desligar em Notificações; app e Worker).
- **Por baixo:** o mesmo lote do `recanto.visit` leva `gift: [{k, n}]` e `note: ['…']`; o Worker limpa (só itens que dão para dar, 1 a 10; bilhete sem quebras, até 120) e conta o limite em `visitlog`. O dono guarda no save `mail` (até 30) e `notes` (até 10). Na visita, o jogo carrega o save de quem visita para os presentes e salva só ele (a fazenda do dono continua sem salvar). Antes de atravessar o portal, espera o último lote (até 5 s).
- **Fazenda de teste:** dá para testar presente e bilhete; nada é enviado e o seu inventário de verdade não muda.
- **Testes:** Worker 41/41 (1 novo: presentes e bilhetes com limite), Rules 27/27 (`mail` e `notes`). No dev, `__recanto.debugTick(n)` avança o jogo sem depender da tela (com o painel escondido o navegador quase não desenha).
- **Testado no Sandbox (812×375):** na fazenda de teste, deixar 2 queijos e um bilhete (a bandeirinha sobe e o bilhete aparece na placa), voltar e conferir que o inventário real não mudou; em casa, a ajuda simulada chegando (`debugVisits`) com 2 presentes e 1 bilhete, abrir o correio (+4 🌽, +2 🥚) e ler o recado. **Falta:** a visita de verdade entre duas contas e a notificação (precisam do Worker e das Rules publicados) e ver no celular.
- **Correções (08/12, PC de casa):** bilhete limitado a 120 caracteres contando o emoji como um (antes, um emoji na 120ª posição ficava cortado ao meio); o painel do correio e da placa (`data-recanto="mailbox"`) fica acima da faixa da visita (`z-index` 6). Conferido no Sandbox na fazenda de teste.

## Computador e rótulos (V37, 09/12/2026)
- **Mudou em 12/12/2026:** clicar não anda mais e o botão direito usa a ação (issue #3); as duas linhas abaixo ficam como histórico.
- **Mudou em 13/12/2026:** clicar com o direito usa a ação; segurar e arrastar gira a câmera, sem prender o mouse.
- **Clique do mouse:** clicar no chão faz o personagem andar até lá; clicar num objeto (quadrado da plantação, caixa de correio, placa, loja, poço, caixa de venda, câmbio, portal, animais, máquinas, placas de terreno) anda até ele e faz a ação ao chegar. No quadrado da plantação só age no quadrado clicado. Teclado/joystick cancelam a caminhada. Só para mouse (`pointerType === 'mouse'`); no celular o toque continua girando a câmera.
- **Câmera:** segurar o botão direito prende o mouse (Pointer Lock) e mexer gira a câmera; se o navegador não deixar prender, arrastar com o botão direito gira do mesmo jeito. Arrastar com o esquerdo e a rodinha continuam como antes.
- **Rótulo em cima do objeto:** o texto que ficava embaixo do botão de ação agora flutua pequeno em cima do objeto, só quando o personagem está perto (na plantação, só parado). Cada ação leva o ponto do objeto em `at` (módulos `mailbox`, `animals`, `tools`, `machines`, `estate`; lugares fixos via `withSpot` em `game.js`).
- Testado no ADM Sandbox (1024×640): clique na caixa de correio e na placa (anda até lá e abre "Ler recados"), botão direito sem erro.
- **Câmera livre (computador):** botão 🖱️ no topo (só aparece com mouse) ou tecla **C**. O mouse fica preso (Pointer Lock) e só de mexer a câmera gira; clique esquerdo faz a ação de onde o personagem está; **Esc** solta o mouse (e não fecha o Recanto). Abrir uma janela (loja, correio…) solta o mouse sozinho e, ao fechar, ele volta a ficar preso (`syncFreeLook`, 13/12/2026).
- **Tutorial:** passeio guiado na primeira vez em cada aparelho (`localStorage` `elo-recanto-tour-v1:{uid}`; não grava na nuvem nem passa pelas Rules). 11 passos: boas-vindas, controles (texto diferente para mouse e toque), plantação/energia, loja, poço, venda e pedidos, moedas e câmbio, casa/correio/recados, portal, crescer a fazenda, fim. A câmera desliza até cada lugar com um ⬇ em cima; joystick, hotbar e ação somem durante o passeio. Rever: Configurações → "📖 Ver tutorial de novo". Em telas baixas (celular deitado) o cartão fica no canto direito.
- Testado no ADM Sandbox (1024×640 e 812×375): o tutorial abre sozinho, navega, marca como visto e devolve os controles; a câmera livre mostra aviso quando o navegador não deixa prender o mouse (o painel de testes não deixa; conferir no navegador de verdade).

## 28. Fase 3, bloco E: animações, qualidade, Vila, NPCs e minigames (10/12/2026)

Plano combinado com o usuário (ordem de entrega):

| Bloco | O quê | Estado |
|---|---|---|
| **E1** | Animações melhores, andar/correr, câmera livre e "ver de frente" | feito (§28.1) |
| **E2** | Qualidade **Ultra** | feito (§28.2) |
| **E1.1** | Boneco com mais qualidade (normais suaves e luz própria) | feito (§28.4) |
| **E3** | **Akai Ville**: área separada, com transição curta, feira, mural e praça | feito (§28.5) |
| **E3.0** | Rosto desenhado, enxada de verdade, culturas rápidas e fazenda já plantada | feito (§28.6, §28.7) |
| **E4** | **NPCs**: moradores originais com rotina, conversa, amizade, presentes e pedidos | implementado local; validar |
| **E5** | **Trio da Colheita**: minigame de combinar 3 (peças e regras nossas, não é cópia de nenhum jogo) | implementado local; validar |
| **E6** | Mais minigames: pesca, pegar galinhas, memória a dois | implementado local; validar |
| **E7** | **Personalização externa da fazenda**: caminhos, canteiros e objetos decorativos | implementado local; validar |
| **E8** | **Animais com personalidade**: temperamentos, passeios e reações próprias | primeira leva |
| **E9** | **Cantinho de fotos** em Akai Ville, com pose e enquadramento do personagem | implementado local; validar |

- Prêmio dos minigames: **moedas da fazenda**, com limite por dia, sem Worker (decisão do usuário).
- A vila (**Akai Ville**) é **área separada** (decisão do usuário): entra pelo portão no fim da estrada, com uma tela curta.
- O usuário também aprovou: melhorar o criador de personagem do Perfil; ampliar o rosto/skins e modelos do Recanto; movimento secundário das roupas no Alto e Ultra, com opção para desligar no Alto.

### 28.1 E1: animações, andar/correr e câmera
- **Animações da Universal Animation Library (Quaternius, CC0)** copiadas para o esqueleto do Ultimate Modular: `npm run recanto:anims` (`scripts/recanto-anims.mjs`, lê `../assets-work/ual/UAL1_Standard.glb` e `UAL2_Standard.glb` + `men/Farmer.gltf`/`women/Casual.gltf`) gera `public/recanto/models/{m,f}-anims-ual.glb` (~560 KB cada, 23 clipes). Os clipes básicos (`{m,f}-anims.glb`) continuam iguais; os da UAL chegam depois, em segundo plano.
  - Cópia pelo "delta de pose no espaço do mundo": os dois esqueletos estão em T e olham para +Z. Pés seguem a canela (no Modular o pé é filho da raiz, por causa do IK); dedos `index_01` → `Index2` (o `Index1` do Modular é o metacarpo). Só raiz, quadril e pés levam translação.
  - Clipes: Water, Plant, Harvest, Chop, Carry, Eat, Open, PickUp, Throw, Yes, No, FoldArms, Lantern, Rail, Talk, Dance, SitDown/Sit/SitTalk/StandUp, JumpStart/JumpAir/JumpLand.
- **Cada ação tem a sua animação e ferramenta na mão** (`ACTION_ANIM` em `game.js`; ferramentas em `src/recanto/props.js`): arar = enxada (Chop), plantar = saquinho de sementes, regar = regador despejando, colher = foice, vender/retirar/colocar = pegar, correio = abrir, comer = comer. A pegada de cada ferramenta (`PROP_GRIP` em `character-gltf.js`) foi ajustada olhando o quadro-chave de cada clipe.
- **Carregar:** com uma colheita ou produto selecionado na barra, o personagem leva um caixote com o emoji do item (pernas andam, braços seguram).
- **Parado:** depois de 9 s cruza os braços. Ação bloqueada balança a cabeça ("não"). Pulo com impulso, no ar e aterrissagem.
- **Sentar:** banco do lago ("Sentar no banco"; andar ou pular levanta).
- **Andar e correr:** no computador, **Shift** corre. No celular, botão **Andar/Correr** acima do joystick (fica salvo no aparelho, `elo_recanto_run_v1`); joystick pouco empurrado = mais devagar. Velocidades 1,75 m/s (andar) e 4,1 m/s (correr), com a passada sincronizada.
- **Câmera livre:** arrastar gira para os lados **e** para cima/baixo; pinça/rodinha aproxima de 0,22× a 1,45×; toque duplo volta ao normal. A câmera não entra em paredes e telhados (raio do personagem até a câmera).
- **Ver de frente** (botão roxo acima da ação, tecla **V**): a câmera vai para a frente do personagem, de perto, e ele acena. Serve para ver o rosto e a skin comprada. Andar volta à câmera normal.
- **Animais:** mais variações paradas (comendo, cabeça baixa, olhando), às vezes galopam e pulam de alegria com carinho.

### 28.2 E2: qualidade Ultra
- Novo nível **Ultra ✨** em Configurações (`src/recanto/quality.js`). O **Automático nunca escolhe Ultra**: é só por escolha (computador ou celular topo de linha). Se o jogo ficar lento no Automático, ele desce de nível como antes.
- O pós-processamento fica em `src/recanto/post.js`, carregado só quando alguém escolhe Ultra:
  1. cena com MSAA ×4 em HDR;
  2. **oclusão de ambiente (GTAO)**, que reaproveita a profundidade do desenho principal (não desenha a cena de novo) e reconstrói as normais;
  3. **brilho (bloom)**: de dia, só o que passa do branco; à noite, os lampiões, vagalumes e o portal ganham halo;
  4. tom de cor Neutral (exposição 1,12);
  5. acabamento: saturação ×1,1, contraste ×1,05 e vinheta leve.
- Também no Ultra: sombra 4096 cobrindo 28 m em volta do personagem (era 20 m) e mais grama (até 700 tufos).
- **Vento na grama** no Alto e no Ultra (shader; a onda passa pelo mapa).
- Movimento secundário dos materiais de roupa no Alto e Ultra, com oscilação amortecida no shader. No Alto há um controle para desligar só esse efeito; no Ultra ele fica ligado.
- Custo medido no notebook da empresa (GPU integrada, 1024×768): desenho direto ~19 ms; Ultra completo ~42 ms. A oclusão custa ~13 ms (com o passe de normais próprio custava ~31 ms).

### 28.3 Recursos baixados para os próximos blocos (fora do repositório)
Todos do Quaternius, licença CC0, em `Elo-NEW/assets-quaternius/`, cada um na sua pasta com os `.glb` extraídos em `glb/`:
- **Medieval Village Pack** (39 modelos): casas, estalagem, ferreiro, estábulo, serraria, moinho, torre do sino, barracas de feira, poço, gazebo, carroça e outros. Base da **Vila (E3)**.
- **Ultimate Food Pack** (50 comidas): presentes e pedidos dos NPCs (E4), peças do Trio da Colheita (E5).
- **Animated Fish Bundle** A (peixes animados, varas, iscas, minhoca, píer, barco) e B (golfinho, baleia, arraia…): **pesca (E6)**.
- Vieram do **Poly Pizza** (`poly.pizza/u/Quaternius` → Lists → pacote → Download GLTF), porque o itch.io (onde fica o **Medieval Village MegaKit**, a versão modular com 304 peças) é bloqueado na rede da empresa. Se a Vila precisar de peças modulares, baixe o MegaKit em casa: quaternius.com → Medieval Village MegaKit → Download → itch.io → "No thanks, just take me to the downloads" → Standard.

### 28.4 Boneco com mais qualidade (10/12/2026)
- **Normais suaves:** os modelos do Ultimate Modular vêm com normais facetadas (cada triângulo com a sua), por isso braços, rosto e cabelo pareciam "quadrados". Ao carregar, cada vértice passa a usar a média das faces que encostam nele, menos nas quinas acima de 65° (gola, sapato, aba do chapéu), que continuam marcadas (`smoothNormals` em `character-gltf.js`, uma vez por malha; ~20 ms no primeiro personagem).
- **Luz própria do personagem:** material `MeshStandardMaterial` com um mapa de ambiente suave (uma sala clara, `RoomEnvironment` → PMREM, refeito a cada renderer novo em `makeRenderer`). Dá volume de todos os lados: o rosto e os braços não ficam escuros quando o sol está atrás. O mundo e os animais continuam em Lambert.
  - Força: 0,08 à noite e no começo/fim do dia, até 0,20 ao meio-dia (`setCharacterLight` chamado em `updateDayNight`). Assim o boneco não "acende" mais que o cenário à noite.
  - Acabamento pelo nome do material: roupa fosca (0,85), pele 0,62, cabelo 0,55, olho e visor brilhantes; `Gold`/`Earrings`/`Metal*` são metal e refletem 3× mais (coroa do rei, armaduras, sci-fi).
- A vitrine do ADM (outro renderer) usa Lambert liso, sem a luz própria.
- Testes comparados lado a lado (dia, entardecer e noite; homem, mulher, rei e sci-fi): luz de contorno (fresnel) e ambiente mais forte (0,3–0,6) ficaram piores, porque a borda "brilha" e a cor da roupa desbota.

### 28.5 E3: Akai Ville (feito, 10/12/2026)
O desenho foi aprovado com as recomendações (mapa + feira + mural, portão no fim da estrada). O nome em inglês foi pedido pelo usuário: **Akai Ville** ("akai" é vermelho em japonês, o fio vermelho do Elo; as placas têm o fio desenhado embaixo do nome).

**Como chegar:** portão com placa no fim da estrada principal da fazenda (lado leste, `FARM_GATE` em x 21,6). Chegando nele aparece **"Ir para Akai Ville"**. Uma tela curta com o nome cobre a troca (0,45 s); na primeira ida os prédios carregam enquanto ela está fechada. A volta é pelo portão "Fazenda", na entrada da vila. Na visita à fazenda do parceiro o portão é só cenário.

**Por baixo:** a vila fica na mesma cena, longe da fazenda (`VILA_ORIGIN`, z = 170, além da neblina e do alcance da câmera). Entrar troca a posição, os limites (±19 m) e as colisões, e esconde/mostra o grupo da vila. Renderer, HUD, controles e personagem são os mesmos.
- Código: `src/recanto/vila.js` (mapa, portões, feira, mural, noite) e `shared/recanto-vila.js` (regras da feira e do mural, `cleanVila`).
- Modelos: `public/recanto/models/vila.glb` (1,1 MB, 23 modelos), gerado por `npm run recanto:vila` (`scripts/recanto-vila.mjs`, lê `../assets-quaternius`): Medieval Village Pack + píer e barco do Animated Fish Bundle (Quaternius, CC0). Árvores em volta vêm de `nature.glb`.

**Mapa (~38 × 38 m):**
```
                         N
   [casa]          [estalagem]          [torre do sino]
 [casa]   [gazebo]  ( PRAÇA  )  [poço]       [moinho]
          fogueira e 3 bancos    [feira: 3 barracas, carroça]
 [ferreiro]                      [mural]      [estábulo]
 [lago + píer + barco]
                  [portão "Fazenda"]
                         S
```

**O que funciona:**
1. **Feira:** vende colheitas e produtos com **preço do dia** (meia-noite de Brasília, igual para todo mundo). 2 itens pagam mais (+20% a +40%) e 1 paga menos (−20%); o resto paga o preço da caixa da fazenda. Entram as culturas (menos as rápidas do começo) e os produtos dos animais; o dourado segue o fator do item normal. As ofertas aparecem primeiro e a venda conta para os pedidos do dia ("vender").
2. **Mural:** 3 **encomendas da semana** (viram na segunda 00:00 de Brasília, com a estação e a loja de skins): 2 culturas da estação e 1 produto dos animais (ovo, leite, maionese ou queijo). Quantidade pelo tempo de crescimento (até 2 h: 12–16; até 6 h: 8–12; mais: 4–6; produtos: 2–6). Prêmio = quantidade × preço × 1,6, de 10 em 10 moedas. Dá para entregar aos poucos; "Receber" aparece quando completa. O botão de ação mostra "Mural (1 pronta)".
3. **Noite:** as janelas acendem (materiais `Windows` ganham brilho) e a fogueira tem chamas e luz que tremem. O sino toca às 6h, 12h e 18h do relógio do jogo (som sintetizado `bell` em `audio.js`).
4. **Estalagem e praça:** a estalagem abre o Trio da Colheita (E5), o píer abre pesca e o gazebo abre memória a dois (E6); os interiores das casas e da estalagem continuam fechados. O pega-pega começa no painel do galinheiro.

**Salvar:** campo novo `vila` no documento da fazenda: `{ w: semana do mural, p: entregues [3], c: recebido [3] }` (`emptyVila`/`cleanVila`; ao virar a semana, zera). As Rules aceitam `vila` na lista `hasOnly` de `recantoStateIsHonest`, com `w` inteiro e `p`/`c` listas de até 3. **As Rules vão antes do app**, senão o salvamento na nuvem da fazenda inteira é recusado: ✅ publicadas em 10/12/2026, com teste novo em `database/tests/rules.test.mjs` (Rules 27/27). O Worker também foi republicado (`1cc9546d`) para aceitar presentes com as culturas rápidas.

**Fica para depois:** música própria da vila, roda do moinho girando, halo das janelas no Ultra, visita a dois na vila e interiores (estalagem e casas).

### 28.6 Rosto desenhado e enxada de verdade (10/12/2026)
- **Rosto** (`src/recanto/face.js`): o rosto do Ultimate Modular parecia "seco" (olhos pequenos e sobrancelhas duras). Agora é um decalque desenhado num canvas 512×512, colado na frente da cabeça (cópia dos triângulos da pele virados para a frente, presa ao osso da cabeça, um pouco à frente para não piscar).
  - Olhos grandes com dois brilhos, cílios no corpo feminino, sobrancelhas na cor do cabelo, bochechas rosadas e boca com cor tirada da pele. Na pele bem escura, os olhos ganham um contorno claro e fino.
  - Os olhos originais e as sobrancelhas de malha (fazendeiro, rei, bruxa, sci-fi) são escondidos: pedaços pequenos da malha de cabelo/chapéu na altura da testa são tirados (`stripBrows`).
  - Expressões: piscar a cada 2–6 s, olhos felizes ao acenar/"sim"/colher (`express('happy')`), e ainda fechado, corações, piscadinha, surpreso e apertado para os próximos blocos.
  - Testado em 15 cabeças (homem, mulher, coque, barba, chapéu, rei, bruxa, capacete, hijab, soldado, punk, pele clara e escura).
- **Arar com enxada** (`src/recanto/hoe-anim.js`): nenhum clipe da biblioteca parecia alguém arando. A animação é feita no jogo (uma vez por corpo): as duas mãos seguram o cabo, levantam a enxada acima do ombro, batem no chão à frente com o tronco inclinado e puxam a terra. Braços por IK de dois ossos, pernas paradas na base do clipe "Chop", dedos fechados no cabo, encaixe da enxada na mão calculado junto.

### 28.7 Começo mais rápido: culturas rápidas e fazenda já plantada (10/12/2026)
Pedido do usuário: 1 h para a primeira colheita fazia a pessoa desistir, e começar com sementes não ensinava o ciclo.
- **Culturas rápidas** (todas as estações, `starter: true`, rendem pouco):

| Cultura | Tempo | Semente | Venda | Energia | Modelo |
|---|---|---|---|---|---|
| 🌾 Trigo | 5 min | 3 | 5 | 2 | `Rice` |
| 🫐 Amora | 10 min | 4 | 8 | 3 | `BushBerries` |
| 🍚 Arroz | 20 min | 6 | 13 | 5 | `Wheat` em tufo de 5 |

  Não entram nos pedidos do dia, na feira nem no mural. `crops.glb` foi refeito (`npm run recanto:crops` refaz só as culturas). **Desde 13/12/2026 as plantas vêm do Blender (§28.33).**
- **Fazenda nova já plantada:** o 3×3 começa maduro (duas fileiras de trigo, uma de amora), com **20 moedas** (eram 150) e inventário vazio (`starterTiles` em `farm-state.js`).
- **Primeiros passos:** um cartão no canto ensina **colher 9 → vender → comprar sementes → plantar → regar**, com a seta apontando o lugar de cada passo; no fim, "Você aprendeu o ciclo da fazenda! 🌱". Aparece só em fazenda nova (nada colhido nem ganho e com as culturas iniciais maduras); guardado em `elo-recanto-steps-v1:<uid>`. A apresentação (tour) foi atualizada.
- **Worker:** presentes de visita com as culturas novas (`crop:wheat`, `crop:berries`, `crop:rice`) só passam depois de publicar o Worker de novo (`cleanVisitBatch` confere em `RECANTO_CROPS`).

### 28.8 E7: construção e decoração da fazenda (10/12/2026)
- O botão **Meu quintal** abre o catálogo enquanto a pessoa está na fazenda. A decoração pode ser colocada por todo o mapa jogável da fazenda; plantações, casas, construções, lago e outros obstáculos ficam protegidos contra sobreposição.
- Catálogo inicial de 11 modelos já carregados em `nature.glb`: flores, arbustos, plantas, pedras e peças de caminho. A pessoa compra com moedas da fazenda e escolhe o objeto no catálogo ou em **Guardados**.
- **Controles de construção:** no computador, a prévia fantasma acompanha o mouse; clique ou arraste e solte para colocar. No celular, arraste com o dedo e solte. Objetos já colocados podem ser arrastados diretamente; um toque/clique seleciona e mostra ações para mover, girar ou guardar. O encaixe usa quadrados de **0,5 m**. **R** ou **Girar** roda em passos de 90 graus. **×** cancela a movimentação; **Esc** termina a edição.
- Durante a construção, uma grade de quadrados cobre toda a área jogável. A célula do item tem pelo menos 0,5 m, mesmo para flores pequenas. O objeto fantasma e a seleção têm preenchimento, contorno e quatro alças nos cantos: verde significa espaço livre, vermelho indica bloqueio, amarelo marca um item selecionado. A barra informa a causa do bloqueio: limites do mapa, casa, plantação, obstáculo, outro objeto ou personagem perto demais.
- Os itens e o estoque ficam em `garden` no estado da fazenda; saves anteriores recebem o valor vazio durante a migração. As Rules fonte aceitam até 100 peças colocadas e 20 tipos no estoque.
- **Correção da colocação e seleção (10/12):** a construção abrange agora o mapa inteiro da fazenda. O ponteiro controla a prévia e soltar confirma; objetos colocados mantêm a seleção e podem ser arrastados. A grade e o encaixe usam células de 0,5 m, com destaque mínimo de uma célula. O fantasma e as alças usam contorno de alto contraste. O build foi conferido; ainda falta validar o fluxo visual no Sandbox e no aparelho. As alterações estão na branch `feat/etapa5`.

### 28.9 E9: cantinho de fotos em Akai Ville (10/12/2026)
- Um cenário de madeira, flores e painel ilustrado marca o cantinho de fotos. Ao interagir, o personagem vai para a marca, fica voltado para a câmera e o jogo guarda a posição e a câmera anteriores para restaurá-las ao sair.
- O modo oferece três poses (sorriso, aceno e sentado), três enquadramentos (corpo todo, retrato e rosto) e **Limpar tela**. A captura usa a ferramenta de screenshot do aparelho; o jogo não grava nem envia imagens.
- **Consertado em 12/12/2026.** O palco foi para (7; 10,2), entre o portão e a feira (`SPOTS.photo` em `vila.js`); antes ficava dentro da área do estábulo. A frente do palco (z positivo) precisa continuar livre por uns 7 m, porque neste modo a câmera não desvia de obstáculos.
- **Câmera:** `PHOTO_SHOTS` (`game.js`) diz a altura do centro e quantos metros precisam caber; `photoLens` calcula a distância e desloca a imagem para a parte livre da tela.
- **Banquinho:** `photoStool` aparece só na pose "Sentado", com a altura e o recuo de `sitPose`. À noite, a luz da fogueira vira o refletor do palco, para não somar mais uma luz na vila.
- **Falta:** conferir num celular de verdade.

### 28.10 Criador do Perfil e rosto configurável (10/12/2026)
- O editor do Perfil foi separado em abas de **Rosto**, **Aparência** e **Roupas**. A seleção de aba não marca o perfil como alterado; respostas atrasadas da busca do esquema do Avataaars não substituem mais uma edição aberta depois.
- O guarda-roupa da casa ganhou a aba **Rosto**: tons de pele e olhos, formatos de olhos e boca, sobrancelhas, sardas e bochechas. As opções ficam salvas no estado da fazenda.
- O decalque do personagem usa a cor dos olhos, desenha armações e lentes escuras, e permite variar sardas, blush e espessura das sobrancelhas. O corpo e o rosto recebem o mesmo tom de pele escolhido.
- **Estado local:** ainda falta conferir visualmente no Sandbox e em aparelho. Nenhum teste nem build foi executado nesta etapa.

### 28.11 E4: moradores e pedidos pessoais (10/12/2026)
- **Substituído pela rotina da §28.45.** Cinco moradores aparecem na Akai Ville entre 6h e 22h, circulam entre seus pontos de trabalho e a praça, e descansam à noite. Usam os modelos, animações e materiais já incluídos no app, com nome visível acima do personagem.
- Ao conversar, a amizade sobe uma vez por dia até cinco corações. Cada pessoa recebe um presente por dia, com bônus para os itens de que gosta; pedidos pessoais trocam toda semana e pagam moedas e amizade.
- A feira, o mural e o modo de fotos continuam disponíveis; as casas e o interior da estalagem seguem fechados para uma etapa própria.
- `vila.f/t/g/r` guarda amizade, última conversa, último presente e pedido semanal. A migração mantém o progresso do mural e preenche os mapas dos moradores. `database/firestore.rules` foi atualizado para limitar esses mapas aos cinco IDs conhecidos.
- **Conferido em 12/12/2026:** Rules com teste no emulador e os cinco moradores presentes na vila durante o dia. Rules publicadas no mesmo dia. Faltam conferir conversa, presente e pedido semanal, e o celular.

### 28.12 E5: Trio da Colheita na estalagem (10/12/2026)
- A interação com a estalagem abre o minigame de combinar três peças, com tabuleiro 7×7, cinco peças de colheita e 12 trocas por rodada. Combinações podem gerar cascatas; trocas sem combinação não gastam movimento.
- A rodada paga 50 moedas a partir de 150 pontos e 80 moedas a partir de 300. O saldo ganho no minigame tem teto compartilhado de 200 moedas por dia; não usa Worker.
- `vila.td/tc` guarda o dia e as moedas já ganhas nos minigames. O limite compartilhado reseta diariamente; a regra local de Firestore aceita o estado e restringe `tc` a 0–200.
- **Conferido na bancada em 12/12/2026:** a rodada vai até o fim, paga conforme os pontos e respeita o teto diário. Falta o celular. A revisão para virar "jogo de verdade" está na issue #7.

### 28.13 E6: pesca no píer (10/12/2026)
- Ao se aproximar do píer, a ação abre três arremessos. A boia espera um intervalo aleatório, sinaliza a mordida e fica disponível por pouco mais de um segundo; cada puxada no tempo fisga um peixe.
- Cada peixe rende 30 moedas. O prêmio usa `vila.td/tc`, compartilhado com o Trio da Colheita, com o mesmo teto diário de 200 e reset diário.
- Ao fechar o painel ou sair da vila, a rodada em andamento é interrompida sem prêmio. O código não altera inventário de peixes nem chama Worker.
- **Conferido na bancada em 12/12/2026:** as três mordidas, o prêmio (30 moedas por peixe) e o teto diário. Falta o celular. A revisão para virar "jogo de verdade" está na issue #7.

### 28.14 E6: pega-pega com galinhas (10/12/2026)
- No painel do galinheiro, quem tem galinhas pode iniciar uma rodada de 25 segundos. Durante a brincadeira, elas correm para longe quando o personagem se aproxima; ao chegar perto, aparece a ação **Pegar**.
- A rodada permite pegar até três galinhas (ou todas, se houver menos). Cada pega rende 20 moedas, sujeitas ao teto compartilhado de 200 moedas por dia do Trio e da pesca. As aves capturadas reaparecem no cercado ao terminar.
- A amizade, os produtos, a alimentação e os estados dos animais não são alterados pela brincadeira.
- **Conferido na bancada em 12/12/2026:** as três galinhas são pegas e o prêmio sai. A volta delas ao cercado está no código, mas não foi olhada na tela. Falta o celular. A revisão para virar "jogo de verdade" está na issue #7.

### 28.15 E6: memória a dois no gazebo (10/12/2026)
- Um tabuleiro de 4×4 tem oito pares. Duas pessoas revezam os turnos no mesmo aparelho; um par certo soma ponto e mantém a vez, enquanto uma tentativa errada vira a vez depois de as cartas ficarem visíveis por um instante.
- Quem vence ganha 40 moedas; empate ganha 20. O pagamento usa o teto diário compartilhado de 200 moedas em `vila.td/tc`; fechar a partida antes do fim cancela sem prêmio.
- **Conferido na bancada em 12/12/2026:** pares, troca de vez, fim de jogo e prêmio limitado pelo teto diário. Falta o celular. A revisão para virar "jogo de verdade" está na issue #7.

### 28.16 Boneco próprio do jogo (12/12/2026)
- **O modelo antigo ficou só de reserva.** `loadCharacter` (`character-gltf.js`) monta o boneco do Elo (`character-elo.js`); se ele não carregar, usa o Ultimate Modular, sem skins. Os dois devolvem a mesma interface (`rig`) e passam pelo mesmo controlador de animações.
- **Os modelos são gerados por código**, sem arquivos de terceiros nas malhas: formas por campo de distância (`scripts/characters/sdf.mjs`), cabeça (`head.mjs`), roupas (`outfits.mjs`) e proporção e pesos (`rig.mjs`). Para mudar o tamanho da cabeça ou das pernas, mexa nas constantes de `rig.mjs` e rode os dois geradores.
- **Ordem:** `npm run recanto:characters` e depois `npm run recanto:characters-anims`. O segundo lê as animações antigas (`<m|f>-anims.glb` e `-anims-ual.glb`, CC0), que precisam continuar no projeto.
- **Roupa ou cabelo novo:** acrescente a peça em `outfits.mjs` ou `head.mjs` e o nome em `src/recanto/elo-catalog.js`.
- **Cuidados aprendidos:** a pose em T dos modelos antigos só existe nas matrizes de ligação (a pose dos nós é a do "Idle"); o `AnimationMixer` não reescreve osso parado, então deslocamento feito à mão se acumula; as pernas da calça não podem se encostar abaixo do gancho; e o redutor de triângulos precisa levar em conta os pesos dos ossos.

### 28.17 Skins no estilo novo (12/12/2026)
- **Catálogo:** `shared/recanto-skins.js` (`THEMES`: tema, grupo, nomes, emoji, preço). Cada tema vira `m-<tema>` e `f-<tema>`. `RECANTO_SKIN_OFFERS` diz quantos temas entram por semana (6); a ordem salta pela lista para a semana sair variada.
- **Modelos:** `scripts/characters/skins-*.mjs`, com as peças prontas de `skin-kit.mjs` (chapéu, capuz, coroa, capa, asas, rabo, botas, quimono, vestido, macacão de bichinho…). Cada arquivo `elo/skin-<tema>[-m|-f].glb` tem até quatro partes: `over` (cabeça), `body`, `legs` e `feet`.
- **Cabeça:** o enfeite vai por cima do cabelo do avatar e cresce conforme a altura dele (`HAIR_FIT`). Chapéu e capuz trocam o cabelo por uma base baixa (`base-hat-*`, `base-hood`). Véu continua com qualquer skin.
- **Materiais:** `METAL` (brilho) e `GLOW` (aceso de noite), marcados por cor.
- **Skin nova:** (1) desenhe em `skins-*.mjs`; (2) acrescente a linha em `THEMES`; (3) `node scripts/recanto-characters.mjs skin-<tema>`; (4) gere a miniatura com `scripts/characters/photos.js` (roda no navegador, com o servidor de desenvolvimento) e salve em `public/recanto/skins/<id>.webp`; (5) `npm run test:unit` confere se falta ou sobra arquivo.
- **Cuidados aprendidos:** peça escondida é cortada só dentro da mesma parte, porque as partes se misturam; calça afina dentro do cano da bota; saia de vestido pertence às pernas.

### 28.18 Tela de skins (13/12/2026)
- **Pedido do usuário:** ao abrir o guarda-roupa, ver o personagem de frente, girar para os lados, clicar numa skin e ver a prévia, com um layout no espírito do Fall Guys. Só a organização serviu de referência; cores, pedestal e peças são nossos.
- **Onde:** `src/recanto/wardrobe.js` (abas, cartões, compra) e `src/recanto/wardrobe-stage.js` (palco 3D). Saiu do `game.js`.
- **Prévia:** `draft` é a roupa no palco; nada é salvo até **Vestir** ou **Comprar por 🪙**. Em **Minhas**, escolher uma parte troca só ela, e dá para montar várias partes antes de vestir. Trocar para **Minhas** com uma skin ainda não comprada volta para a roupa de agora. A seta ao lado do botão também desfaz.
- **Palco:** cena própria desenhada com o renderer do jogo (`wardrobe.render` no laço principal), sem segundo contexto WebGL. `setViewOffset` põe o personagem no meio do pedaço livre da tela. O botão no canto alterna entre corpo inteiro e rosto; um toque no personagem faz ele acenar. No Ultra a tela é desenhada em 2×, porque o pós-processamento (que suaviza as bordas) não entra aqui.
- **Raridade** (`recantoSkinRarity`, `shared/recanto-skins.js`): só visual, sai do preço.
- **Cartão "Meu visual":** a foto é tirada na hora, do avatar da pessoa (`stage.portrait`).
- **Celular deitado:** o título some e o personagem usa a altura toda.

### 28.19 Nomes dos animais (13/12/2026)
- Regras em `shared/recanto-animals.js`: `cleanAnimalName` (14 letras, até 20 unidades para não cortar emoji), `animalNameTaken` (sem repetir, nem entre espécies) e `suggestAnimalName` (o dado).
- `t` guarda a personalidade (`RECANTO_ANIMAL_TRAITS`), sorteada na compra. Nos animais antigos ela saía do nome; na primeira troca de nome, a atual é guardada.

### 28.20 Personagem configurável (13/12/2026)
- **Onde:** guarda-roupa, aba **Personagem**. As opções ficam em `src/recanto/look.js` (`LOOK_SECTIONS`): campo do visual, título, opções e como mostrar (`cards` com foto, `color` com paleta e cor livre, ou botões).
- **Diferente das skins:** cada escolha já é salva. O personagem aparece sem skin nessa aba; o botão embaixo fecha (**Pronto**) ou, se a pessoa está com uma skin, troca para o visual sem ela (**Vestir**).
- **Campos novos do `look`:** `lashes`, `shadow`, `lips`, `mark`, `shoesColor`. Vazio quer dizer "o padrão" (cor da roupa, sem batom…). `facialHairColor` vazio acompanha o cabelo. `pantsColor` só vale com `pantsCustom`.
- **Cabelo, barba ou óculos novos:** a forma em `scripts/characters/head.mjs` (cabelos novos em `hair-more.mjs`, óculos em `glasses.mjs`), o nome em `src/recanto/elo-catalog.js` e a opção em `look.js`; depois `npm run recanto:characters <filtro>` e a miniatura com `lookPhoto` (`scripts/characters/photos.js`), em `public/recanto/looks/`. O teste `tests/recanto-visual.test.mjs` acusa modelo ou miniatura que faltar.
- **Tons novos dos modelos:** `shoes` (calçado) e `stubble` (cabelo raspado, mistura de pele e cabelo).
- **Tamanho:** cerca de 650 KB a mais (15 modelos e 72 miniaturas).

### 28.21 Loja por abas e melhorias (13/12/2026)
- **Regras:** `shared/recanto-perks.js` (puras, com testes em `tests/recanto-loja.test.mjs`). **Tela:** `src/recanto/shop.js`. **Objetos na fazenda:** `src/recanto/equipment.js`.
- **Abas:** Sementes, Adubos, Equipamentos, Animais e Melhorias.
- **Melhorias** (5 níveis: 500, 1.200, 2.500, 5.000 e 9.000): Companhia, Terra boa, Pernas ligeiras, Fôlego, Mão boa e Boa de conversa. Companhia e Terra boa somam no máximo 35%.
- **Itens:** adubo da sorte (25), semente surpresa (40), aspersor (1.800; rega os 8 quadrados em volta, até 24 vezes por dia), estufa com 6 quadrados (9.000) e quatro árvores frutíferas (1.200 cada; 3 frutas a cada 12 h).
- **No save:** `perks` e `gear`, gravados só depois da primeira compra, e `s`, `d`, `n` no quadrado do aspersor. A energia guardada vai até 150. As Rules que aceitam esses campos estão no ar desde 13/12/2026.
- **Versão antiga do app:** quem abrir a fazenda numa versão anterior depois de comprar perde as melhorias, porque ela não conhece os campos.

### 28.22 Óculos, cabelos e fotos (13/12/2026)
- **Óculos** (`scripts/characters/glasses.mjs`): aro liso com espessura, hastes até a orelha e lente de vidro, sem o contorno preto. São 9, com Aro fino, Gatinho, Aviador e Estrela entre os novos.
- **Cabelos** (`scripts/characters/hair-more.mjs`): 19 novos, 40 no total, separados por grupo na tela (o terceiro valor da opção em `look.js` abre um grupo). O degradê são três camadas `stubble` sobrepostas. O cabelo ganhou fios no material (`character-elo.js`). O "Curto" perdeu o topete redondo.
- **Altura dos enfeites de skin:** cabelo novo precisa de uma linha em `HAIR_FIT`.
- **Fotos:** skins em 384 × 512 e opções em 288 × 288, o dobro de antes. O palco do guarda-roupa usa pelo menos 2× de resolução em qualquer qualidade.

### 28.23 Esc, F11 e vozes dos animais (13/12/2026)
- **Esc** fecha só o menu que estiver aberto, um de cada vez. A trava de teclado (`navigator.keyboard.lock`) impede o navegador de usar o Esc para sair da tela cheia; quem sai é o F11 ou o botão. Funciona no Chrome e no Edge. Segurar o Esc por uns 2 segundos ainda sai (regra do navegador), e Firefox e Safari não têm a trava.
- **Vozes:** falam de vez em quando, ao ganhar carinho ou ração e no pega-pega. O volume cai com a distância (13 m), de noite falam menos e dentro de casa ou na vila não se ouvem. As vozes sintéticas foram trocadas por gravações (§28.24).

### 28.24 Sons gravados (13/12/2026)
- **Um arquivo só:** `public/recanto/sounds/recanto.mp3` (368 KB, 48 recortes de 22 sons). `src/recanto/sound-bank.js` diz onde cada um começa. Os dois são gerados por `npm run recanto:sounds` (`scripts/recanto-sounds.mjs`, precisa do ffmpeg), que corta, limpa o fundo e iguala o volume.
- **Originais:** fora do repositório, em `..\assets-work\sounds` (43 gravações baixadas, 23 usadas). Na mesma pasta, `ouvir-sons.html` toca cada som separado.
- **Passos e queda** mudam com o chão: madeira em casa e no píer, pedra na praça da vila, grama no resto (`groundSound` em `game.js`, `groundAt` em `vila.js`). Versões sorteadas sem repetir a anterior.
- **Interface** (moeda, abrir, selecionar) continua gerada por código em `audio.js`.
- **Créditos.** Todas do freesound.org, licença CC0 1.0 conferida em 13/12/2026 (endereço: `https://freesound.org/s/<número>/`):
  - 163727: "Cow mooing in south of France (Limousin)", de felix.blume
  - 201983: "Alpacca makes a noise whilst scratching his throat.wav", de mayanespirit
  - 316920: "Chicken Single Alarm Call", de Rudmer_Rotteveel
  - 328936: "hand brush small rocks_short", de oscaraudiogeek
  - 387083: "Pull Plant", de Jofae
  - 401636: "cows_mooing_mono_4824.wav", de Mystikuum
  - 405115: "WoodType_1_Footstep_MensDressShoe_.wav", de monte32
  - 418417: "Water splash, emptying a bucket 9", de wormer2
  - 422969: "SFXJumpLandingGrass.wav", de WakuWakuWakuWaku
  - 456803: "Chicken clucking", de Breviceps
  - 489940: "LeavesRustlingFast06", de falcospizaetus
  - 494797: "Jacket/Cloth Rustle 9", de brandondelehoy
  - 498503: "Can_watering.wav", de 16F_Panska_Veltrusky_David
  - 521587: "Hiking Boot Footsteps on Grass", de Fission9
  - 593403: "Shoveldirt3.wav", de freesounduser1738
  - 646664: "Landing On The Ground [5]", de SoundDesignForYou
  - 651292: "Digging in wet course sand (1)", de f3bbbo
  - 718593: "Crispy bite", de JoMungus
  - 764586: "Chickens", de elricadavis
  - 834027: "Footsteps On Tile", de IENBA
  - 849840: "shoveling-dirt", de JeffPearson
  - 867553: "COW_MOO", de calebmills99
  - 868310: "Camelids - Alpaca; High Moan, Take 2", de TheKingOfGeeks360

### 28.25 Skins com tecido e estampa pintada (13/12/2026)
- **Estampa é pintura, não relevo** (`scripts/characters/prints.mjs`): cada modelo com estampa leva uma textura de 1024 × 1024 que embrulha corpo e mangas. A borda fica lisa. Nas receitas, `k.paint`, `k.print`, `wrap`, `front`, `back` e `sleeves` pintam; `k.stripe` e `k.add` ainda são peças com volume (cinto, barra).
- **Tecido** (`character-elo.js`, atributo `_CLOTH`): sombra de contato, dobras, trama, costura com pesponto e pelúcia nos bichinhos. Vale para todas as roupas de uma vez.
- **Peças refeitas:** asas do Diabinho e do Dragão, lapelas, escamas do Oceano, flores da Yukata, máscara e ondas da Akai, riscas do Terno, xadrez do Detetive.
- Todos os `skin-*.glb`, as 11 roupas do avatar e as fotos foram refeitos. Preços e save não mudaram.

### 28.26 Casa que o casal muda (13/12/2026)
- **Onde:** dentro de casa, **Decorar → Paredes** (porta de entrada, passagens e janelas) e **Cores** (piso e papel por cômodo, parede de fora e telhado). É de graça.
- **Como:** bolinha azul é a peça, amarela é a escolhida e + verde é onde ela cabe, de meio em meio metro. Passagem pode ser porta (1,2 m) ou arco (2 m).
- **Regras:** nenhum cômodo fica sem caminho até a porta; nenhum móvel fica na frente (o aviso diz qual); peças não se encostam nem cruzam outra parede.
- **Tapete, caminho de terra, correio e placa de recados** acompanham a porta, e o poste que ficaria na frente vai para o lado (`mailbox.place`, `scenery.clearDoor`).
- **Código:** `shared/recanto-house-plan.js` (planta, lugares, regras e save), `src/recanto/house-finishes.js` (10 pisos e 12 papéis desenhados em canvas), `src/recanto/house.js` (tela e modelo).
- **Save:** `plots.<terreno>.pl.<modelo>`, uma planta por modelo de casa. Campo inválido volta ao padrão. As Rules de hoje já aceitam. **Versão antiga do app apaga a planta** ao gravar, porque não conhece o campo.

### 28.27 Skins modeladas no Blender: o cavaleiro é a amostra (13/12/2026)
- **Por quê:** o usuário achou que as skins pioraram com a estampa pintada (§28.25) e pediu uma forma melhor. Autorizou baixar o **Blender 4.5 LTS** (blender.org, gratuito) e combinou: primeiro só o cavaleiro, e **as outras só depois de ele aprovar o estilo**.
- **Como funciona:** um script em Python modela peça por peça, o Blender calcula luz de contato e quinas, e a pintura sai numa textura de 1024 × 1024. Antes, a forma era um cálculo (SDF) com malha grossa e a cor vinha por ponto.
- **Onde:** `scripts/blender/elo_kit.py` (oficina: formas, textura, luz), `paints.py` (aço, ouro, tecido, couro, matelassê, esmalte) e `skins/knight.py`. `scripts/recanto-painted.mjs` põe os ossos, reduz a malha e grava `skin-<nome>.glb`. A lista fica em `scripts/characters/painted.mjs`.
- **No jogo:** `extras.painted` avisa o `character-elo.js` que a cor vem da textura; no alfa, 1 é fosco e 0,5 é metal, que ganha reflexo.
- **Custo:** 484 KB e 26,5 mil triângulos (a antiga tinha 74 KB). As 80 skins nesse nível somariam mais de 35 MB no APK: antes de fazer todas, diminuir cada arquivo ou deixar fora do APK e baixar só quando alguém for usar.
- **Refazer:** `npm run recanto:painted -- knight` (cerca de 1 minuto). `ELO_DRAFT=1` faz uma prova rápida. O Blender só é preciso para refazer modelos; quem roda ou publica o app não precisa dele.

### 28.28 Casas por fora (13/12/2026, issue #5)
- **Quatro fachadas próprias**, com telha em degrau, varanda, floreiras, lampiões, cordão de luzes e chaminé com fumaça:
  - **Casinha:** conto de fadas, com telha escama, telhado curvo, água-furtada e reboco com tijolinhos.
  - **Chalé:** toras, telhado alto, sacada com flores e coração no alto.
  - **Casa de campo:** tábuas claras, ardósia, duas águas-furtadas e varanda em toda a frente.
  - **Casarão:** pedra e reboco, duas torrinhas, frontão, colunas e sacada.
- **Porta de verdade:** abre quando alguém chega perto. Por dentro, as janelas ganharam cortina e varão.
- **À noite:** janelas, lampiões e cordão acendem, com um clarão na entrada. É desenho, não luz nova.
- **Cor da porta e das venezianas:** 10 cores em **Decorar → Cores** (campo `c` da planta; `HOUSE_DOOR_COLORS`). As Rules de hoje já aceitam.
- **Janelas na frente:** entraram no padrão dos quatro modelos. Casa que já tinha planta salva fica como está; dá para acrescentar em **Paredes**.
- **Porta empurra janela** (`moveDoor`): mudar a porta para cima de uma janela leva a janela ao lugar livre mais perto.
- **Postes de luz** saem da frente da casa inteira, não só da porta.
- **Código:** `scripts/blender/houses.py` (modelos) e `tiles.py` (telhas e paredes que se repetem) → `npm run recanto:houses` → `public/recanto/models/houses/<casa>.glb` → `src/recanto/house-outside.js` (montagem, cores, porta, luzes e fumaça). As partes são soltas (telhado, varanda, coluna, batente, folha, janela) porque a porta e as janelas mudam de lugar.
- **Cuidado aprendido:** o WebP descarta a cor onde o alfa é zero; por isso a máscara de cor vai de 0,5 a 1.
- **Custo:** de 350 a 575 KB por casa, baixados só quando ela aparece. No chalé, no Médio: 195 chamadas de desenho contra 204 da casa antiga, e 20 mil triângulos a mais (4%). Enquanto o arquivo não chega, aparece a casa simples.

### 28.29 Fazenda e lagos no Blender (13/12/2026)

O mapa mantém o terreno e os locais de interação. A expansão em [MAPA-RECANTO.svg](MAPA-RECANTO.svg) foi aprovada e implementada na etapa seguinte (§28.30).

- `npm run recanto:world` refaz os dois pacotes GLB e os três pisos em WebP. Para gerar só uma parte, use `npm run recanto:world -- farm`, `-- nature` ou `-- ground`. Use Blender 4.5 LTS e o caminho de `scripts/blender/run.mjs`. A variável ELO_DRAFT serve para prévias locais. Deixe-a vazia ao gerar a versão final.
- `npm run recanto:houses` gera as quatro casas, incluindo o conjunto de janela, cortina e suportes internos. As culturas e a mobília continuam separadas em `npm run recanto:crops` e `npm run recanto:interior`.
- `things.js` encaixa peças e lotes em metros. Os nomes dos nós são usados pelo jogo, inclusive os eixos móveis do moinho, da oficina e do aspersor. As malhas de folhagem trazem o atributo `_LEAF` para cor e vento. Os lotes recalculam a esfera de visibilidade ao trocar de posição.
- `ground.js` combina os caminhos, a areia, a praça, os canteiros e o acesso à porta usando uma máscara por área. `painted.js` controla a estação e a iluminação, e `water.js` desenha os dois lagos. Os píeres de `pier.js` usam coordenadas locais em cada mapa. Ao alterar as tábuas no Blender, confira o apoio dos pés, a sombra, as cordas e a saída para a margem.
- A vila continua com a arquitetura anterior. Recebeu piso, vegetação, portão, água, píer e barco. O jogador ainda pesca pela interação disponível na vila.
- Testes em `tests/recanto-world.test.mjs` conferem os arquivos gerados, a vegetação do quintal e do pomar e os limites dos píeres. No navegador, verificar com fazenda inicial e ampliada, banco, lago nas quatro estações, viagem à vila e retorno. Medir novamente em aparelho físico antes de publicar.

### 28.30 Trilhas e primeira rua de Akai Ville (13/12/2026)

O terreno andável da fazenda passou a 62 × 62 m e o da vila a 50 × 50 m. A decoração e as coordenadas salvas continuam no quintal original. A faixa externa de passeio inclui bosque, jardim, trilha de flores e mirante. Ver `outskirts.js` e `trails.js`.

A estalagem e as bancas vêm de `scripts/blender/plaza.py` e `npm run recanto:world -- plaza`. O pacote é solicitado ao entrar na vila. O resto da vila veio na etapa seguinte (§28.31).

### 28.31 Akai Ville inteira no Blender (13/12/2026)
O usuário aprovou o estilo do Blender ("ficou muito melhor assim") e pediu para refazer todo o mapa por ele.

- **Prédios novos:** floricultura da Lina, padaria do Téo (forno a lenha e vitrine), ferraria do Ivo (forja acesa), torre do sino, moinho, estábulo e coreto. Cada morador agora tem o seu lugar na vila.
- **Praça e enfeites:** fogueira, bancos de tronco, cordões de luz em mastros, mesa de chá, mesa do jogo da memória, carroça, caixotes, mural com papéis e cantinho de fotos com painel pintado e arco de rosas.
- **O que se mexe:** o relógio da torre marca a hora do jogo, o sino balança às 6h, 12h e 18h, as pás do moinho giram, a chama tremula e três chaminés soltam fumaça. À noite acendem janelas, lampiões, vitrines e as lâmpadas da praça.
- **Código:** `scripts/blender/town.py` → `npm run recanto:world -- town` → `town.glb` (2 MB, baixado na primeira ida à vila). `src/recanto/town.js` guarda lugares, caixas de colisão, caminhos, placas e vegetação; `src/recanto/fire.js` desenha fogo e fumaça; `vila.js` ficou com ações, moradores e painéis.
- **Mudar um prédio de lugar:** editar `PLACES` em `town.js` (posição, giro e caixas, medidas no próprio modelo). O mato sai sozinho da frente dos prédios, dos caminhos e dos pontos dos moradores. Caixa com altura também segura a câmera.
- **Neve debaixo de telhado:** os modelos trazem `_SKY` (quanto do céu cada ponto enxerga, calculado em `glb.mjs`). A neve só pousa a céu aberto. Vale para fazenda, feira e vila. As casas usam altura mínima.
- **Câmera:** a árvore que fica entre a câmera e o personagem abre uma janela redonda (`setFocus`, em `painted.js`). A neblina foi para mais longe, para o fundo aparecer no mapa maior.
- **Custo da vila:** 260 a 421 mil triângulos e 109 a 181 chamadas por quadro no Baixo e no Médio (antes do Blender a vila passava de 1,2 milhão no Médio).
- **Sobra:** `vila.glb` (1,1 MB) e `scripts/recanto-vila.mjs` não são mais usados. Ficaram no repositório até o usuário decidir.

### 28.32 Skins baixadas quando a pessoa escolhe (13/12/2026)
Pedido do usuário: deixar as skins fora do instalador e baixar conforme a escolha. Feito com o Codex e terminado aqui.

- **APK:** leva o avatar básico e as 160 fotos do catálogo. Os 112 modelos `skin-*.glb` ficam de fora (`scripts/skin-assets.mjs`; `prepare-capacitor.mjs` confere).
- **De onde vem:** no site, do próprio site. No APK, do GitHub, na revisão exata em que os modelos mudaram pela última vez. Uma atualização futura não muda um APK antigo. Antes de gerar o APK, as skins precisam estar com commit e push.
- **Segurança:** cada arquivo é conferido por SHA-256 antes de usar e guardado no aparelho (`elo-skins-v1`). Depois disso abre sem internet.
- **Na loja:** a compra só libera quando a prévia carrega. Sem internet, o botão vira "Tentar de novo" e nenhuma moeda sai. Na fazenda, a parte que não baixou usa a roupa do avatar, sem mexer no save.
- **Código:** `src/recanto/skin-download.js`, `character-gltf.js`, `wardrobe.js`. Testes em `tests/recanto-download.test.mjs`; a queda de internet foi simulada no navegador.

### 28.33 Plantações no Blender (13/12/2026)
Pedido do usuário: "Plantações e animais", no mesmo estilo do mapa.

- **11 culturas, 4 estágios cada:** broto, planta nova, planta crescida e pronta para colher. Cada cultura tem folha própria (trigo com espiga, milho com pendão, cenoura com rama, tomate com estaca) e o fruto aparece no último estágio.
- **Regras iguais:** tempo, preço, energia e save não mudaram. Saíram de `RECANTO_CROPS` só os campos de desenho (`model` e `cluster`).
- **Código:** `scripts/blender/crops.py` → `npm run recanto:crops` → `crops.glb` (670 KB). O nome do nó é `<cultura>_<estágio>` e o tamanho já é o real: um quadrado é 1 × 1 m. Cultura nova precisa dos quatro nós, e o teste confere.
- **Cor e estação:** as folhas das culturas têm tons próprios (`painted.js`, tons 6 a 10) que não mudam com a estação. No inverno recebem só um pouco de neve.
- **Custo:** a fazenda com um campo misto de 12 × 8 fica entre 340 e 385 chamadas por quadro no Alto, com 558 a 578 mil triângulos. Com a estufa e os dois terrenos plantados, chega a 671 mil.

### 28.34 Galinha, vaca e alpaca no Blender (13/12/2026)
- **Modelos:** `scripts/blender/animals.py` → `npm run recanto:animals` → `animals.glb` (221 KB os três, baixado quando o primeiro animal chega). Vaca com malhas, coleira e sino; alpaca com lã em gominhos e colar de pompons; galinha com penas, crista e rabo em leque.
- **Cada um de uma cor:** o alfa da pintura diz onde entra a pelagem, e o jogo multiplica pela cor (`COATS`, em `critters.js`). São seis cores de galinha e quatro de vaca e de alpaca, na ordem em que os bichos chegam. Não vai para o save.
- **Movimentos em conta, sem animação gravada** (`src/recanto/critters.js`): o passo acompanha o chão andado, a corrida junta as patas, e há poses de pastar, olhar em volta, deitar, esfregar a cabeça e pular. Piscam, respiram, mexem orelha e rabo. O olho fechado é um risquinho pintado, que aparece quando o olho recolhe.
- **Comportamento** continua em `animals.js`: personalidades, distância, pega-pega, vozes, carinho, ração e coleta. **Novo:** à noite eles deitam e dormem, e as tranquilas descansam deitadas de dia.
- **Sombra no Baixo:** mancha no chão, a mesma da pessoa.
- **Mexer na forma:** as juntas ficam em `RIGS` (Blender) e vão dentro do arquivo. Osso novo precisa de um nome que `critters.js` conheça.
- **Sobra:** `animal-cow.glb`, `animal-alpaca.glb` (692 KB) e `scripts/recanto-animals.mjs` não são mais usados. Ficaram no repositório até o usuário decidir, como o `vila.glb`.

### 28.35 Skins no Blender, 1º bloco: os 15 bichinhos (13/12/2026)
Pedido do usuário: "Skins, 1º bloco", no estilo do cavaleiro (§28.27).

- **Quais:** gatinho, ursinho, coelhinho, panda, sapinho, dino, raposa, pinguim, tubarão, vaquinha, porquinho, pintinho, unicórnio, dragão e abelhinha. Um modelo serve aos dois corpos, então são 30 skins do catálogo. Nome, preço, raridade e ids não mudaram: quem já comprou continua com a skin.
- **Como são:** macacão de pelúcia com capuz. O capuz tem a carinha do bicho costurada e abre para o rosto da pessoa; a roupa tem manga com punho, luvas e pés com almofadinha de coração, e o rabo balança.
- **Código:** `scripts/blender/plush_kit.py` é a oficina da pelúcia (pelo, feltro, tricô, escamas, chifre, capuz, orelhas, rabos, dentes, laço, sino, cachecol). Cada bicho é um arquivo curto em `scripts/blender/skins/`. Bicho novo: criar o arquivo, pôr o nome na lista de `scripts/characters/painted.mjs` e rodar `npm run recanto:painted -- nome`.
- **Pesos:** a regra `plush` (`scripts/characters/rig.mjs`) segura a barra do macacão quando a perna sobe e não deixa a barriga ir junto com o braço.
- **Partes soltas:** cabeça, corpo, pernas e pés podem ser misturados com outras skins. O que fica escondido debaixo de outra peça é pintado sem sombra, para não aparecer manchado quando a pessoa usa só a calça, por exemplo.
- **Cabelo:** com o capuz aparece só a franja (`base: 'hood'`); os óculos continuam por cima do rosto. Barba cheia ou comprida vira a curta dentro do capuz fechado (`character-elo.js`), senão atravessava a borda; vale também para o elmo do cavaleiro.
- **Custo:** cada arquivo tem de 200 a 330 KB (3,5 MB os 15; os antigos tinham de 44 a 78 KB) e de 9,5 a 13,4 mil triângulos. O cavaleiro tem 484 KB e 26,5 mil. Continuam fora do APK e são baixadas uma a uma (§28.32).
- **Provas:** `ELO_OUT=<pasta>` grava fora de `public/`, e o comando aceita vários nomes separados por vírgula.
- **Sobra:** `scripts/characters/skins-animals.mjs` (as receitas antigas) não é mais importado por ninguém. Ficou até o usuário decidir.
- **Faltam 64 skins** no estilo antigo.

### 28.36 · História e lendas no Blender (13/12/2026)

O segundo bloco reúne 12 temas e 24 opções da loja. Rei, príncipe, medieval, grego, yukata, Akai, faraó, pirata e caubói têm dois arquivos por tema. Viking, samurai e ninja usam uma malha por tema para os dois corpos. Os mesmos ids continuam valendo nas compras e no guarda-roupa.

- Os moldes em `scripts/blender/wear_kit.py` recebem as medidas do corpo. Os scripts em `scripts/blender/skins` combinam moldes e tecidos. Por exemplo, `npm run recanto:painted -- pirate-m,pirate-f,ninja` refaz os três arquivos indicados.
- A textura de uma peça de pele traz a sombra. O material em `character-elo.js` multiplica essa sombra pelo tom da pessoa. As peças que devem balançar continuam marcadas à parte.
- O avental do vestido medieval acompanha as mesmas dobras da saia para evitar que o verde apareça por cima na corrida. O pirata leva a caveira na frente do chapéu e o cinto por dentro da casaca.
- A geração das miniaturas exige o modelo selecionado. Se o download falhar, o estúdio interrompe a captura. No jogo, o avatar continua disponível quando uma skin falta.

### 28.37 · Catálogo completo no Blender (13/12/2026)

As 52 famílias restantes somam 75 GLBs e 104 opções. O catálogo completo tem 80 temas, 112 GLBs e 160 opções. Os 48 temas que compartilham o mesmo arquivo aproveitam também o mesmo download. As 160 miniaturas WebP ocupam 2,37 MiB. Os modelos somam 24,75 MiB e cada um varia de 118 a 484 KiB, arredondados para cima. O manifesto e a validação SHA-256 seguem §28.32.

- **Gerar** com Blender 4.5 LTS e `npm run recanto:painted -- chef,wedding-f`. Sem filtro, o comando processa o catálogo inteiro. Para limitar a CPU em PowerShell use `$env:ELO_BLENDER_THREADS='6'`. Para provas use uma pasta existente em `ELO_OUT`. Com `ELO_DRAFT` ligado, a textura recebe menos amostras.
- **Modelar** em `scripts/blender/collections_elo.py` (paleta, acessório, corte e motivo), `atelier.py` (montagem e pesos), `headwear.py` (cabeça) e `textiles.py` (estampas). Estas coleções usam atlas de 768 px e filtragem de luz por peça. As demais usam arquivos individuais em `scripts/blender/skins/`. O catálogo em `shared/recanto-skins.js` determina os nomes e as variantes. O gerador de roupas comuns deixou de produzir skins.
- **Fotos** em `scripts/characters/photos.js`. Reiniciar o servidor local depois de recriar os arquivos para atualizar os hashes. Gerar as duas fotos mesmo quando o modelo é compartilhado.
- **Sentar** usa a animação SitSkirt para pernas pintadas com tecido que balança. A pose levanta os antebraços para apoiar as mãos acima da saia, inclusive ao misturar partes. Para recalcular use `npm run recanto:characters-anims`.
- **Conferir** com `npm test` no emulador. O teste em `tests/recanto-skins.test.mjs` decodifica todos os modelos do catálogo, verifica a textura, as quatro peças, os índices dos ossos e os pesos por vértice. No PC de casa, o JAR do Firestore 1.22.0 precisou de `-Duser.language=en -Duser.country=US` ao rodar diretamente com Java 21.
- **Distribuição** exige commit e push dos modelos na branch antes de preparar a parte web do Android. O pacote aponta para a revisão Git que contém os modelos. Reforçar o teste em celular físico antes de publicar.

### 28.38 · Revisão das skins em movimento (13/12/2026)

O bloco "História e lendas" (§28.36) foi revisto parado, sentando, correndo, dançando e acenando. Estes defeitos só apareciam com o boneco se mexendo ou de lado, e foram corrigidos na origem, em `scripts/blender`:

- **Quimonos** (yukata e Akai): a estampa se deformava na lateral da saia e no ombro. Agora o tecido sabe se está na manga ou no corpo (`cloth(arm)`). O Akai voltou a ser vermelho, com ondas douradas só perto das barras.
- **Tamanco, nemes e elmo:** dentes do tamanco refeitos; a touca do faraó ficou achatada em cima e aberta dos lados; a cota de malha não atravessa mais o tabardo.
- **Tira entre as pernas** (viking e piratas): a parte de dentro do cano passava do meio do corpo e ficava presa à outra perna. `tests/recanto-skins.test.mjs` agora recusa qualquer modelo com um triângulo que liga as duas pernas.
- **Rasgos escuros nas saias:** o avesso era pintado escuro e aparecia quando o pano dobrava. `skirt()` agora usa `lined()` (avesso claro) e mais espessura. Quando há uma camada por cima, `under()` pinta a de baixo com a mesma cor. Usar as duas em roupa nova com saia.
- **Barra da túnica** do príncipe e do viking com mais folga, para a calça não aparecer.
- **Vestidos longos da coleção** (mago, bruxa, galáxia, gala, vampira, prenda e noiva): abriam um buraco na frente ao sentar e ao correr, porque o forro ficava perto demais do pano no joelho. `atelier.py` agora usa forro a 2 cm (`solid=.020`) e mais divisões nas saias longas. As saias curtas da coleção não foram geradas de novo.

Conferido em foto parado, sentando, correndo, dançando e acenando, com outros cabelos, óculos, barba e véu, na loja e no jogo (1280×720 e 844×390). Não testado em celular de verdade. Visto no caminho e **não mexido**: a orelha fura o véu de leve, com ou sem skin.

### 28.39 · Móveis e ferramentas no Blender (13/12/2026)

Os 44 móveis da casa foram refeitos no estilo do resto do mapa: madeira mel, tecidos estampados e objetos em cima (chá na mesinha, livros e globo na estante, desenho na televisão, pão na bancada, pato na banheira). Com isso, nada do que aparece no Recanto vem mais do pacote antigo de móveis.

- **Arquivos:** `scripts/blender/furniture.py` (os móveis) e `home_kit.py` (almofadas, panos que caem na beirada, estampas, flores e objetos pequenos). `npm run recanto:furniture` grava `public/recanto/models/furniture.glb` (1,8 MB, 90 mil triângulos nos 45 modelos, de 44 a 6,2 mil cada; a estante é a maior). Uma textura de 2048 serve para todos. Continua carregando em segundo plano, depois da fazenda.
- **Tamanho:** os modelos já vêm em metros; `HOUSE_MODEL_SCALE` e a opção `scale` do catálogo saíram. Cada móvel ocupa os **mesmos quadradinhos** de antes, então as casas decoradas não mudam. `tests/recanto-furniture.test.mjs` mede os 44 e recusa qualquer um que mude de quadradinhos, falte no arquivo ou saia do chão. Ids, nomes, preços e saves não mudaram.
- **Cozinha:** pia, fogão, balcão e armário têm a mesma altura (0,70 m) e largura (0,498 m). Encostados, viram uma bancada só.
- **Luz:** abajures, cogumelo, lanterna, fogo da lareira, forno e televisão são `glass` e acendem à noite. `setWorldLights` guarda o último estado, porque os móveis chegam depois de a noite já ter começado.
- **Material `indoor`** (`painted.js`): pintura pronta, sem neve.
- **Ferramentas da mão:** regador, enxada, foice, saquinho de sementes e caixote da colheita também saíram do código e vieram do Blender (`tools.py`, `npm run recanto:tools`, `tools.glb` de 62 KB, carregado com a fazenda). A pegada (`PROP_GRIP`) é a mesma.

Conferido no Casarão com os móveis todos, de dia, à noite, no modo decorar e em 1280×720 e 844×390; e as cinco ferramentas na mão, nas animações de usar. Não testado em celular de verdade. `interior.glb` e `scripts/recanto-world-assets.mjs` ficaram sem uso e podem sair com o ok do usuário.

### 28.40 · Janelas com a cara de cada lugar e minigames refeitos (13/12/2026)

Pedido do usuário: cada local com visual próprio, "tipo o de sementes", e os minigames consertados, com o pega-pega na fazenda toda e mais tempo. As telas foram desenhadas e aprovadas antes de programar.

**Janelas** (`src/recanto/balcao.js` e `src/styles/balcoes.css`):

- `balcao({ place, title, … })` monta a moldura; `place` escolhe o teto e as cores: `caixa`, `cambio`, `oficina`, `bancada`, `planta` (terrenos e construções), `galinheiro`, `celeiro`, `casa`, `quintal`, `feira`, `mural`, `estalagem`, `pier`, `gazebo`, `correio` e `morador`. Cada arquivo continua dono da própria compra; preços, regras, `data-click` e saves não mudaram.
- `mostrar(el, html)` abre ou redesenha sem perder a rolagem nem o botão em foco. Amarelo paga (`pagar`), verde recebe (`receber`).
- `planta()` desenha as casas em escala a partir de `shared/recanto-house.js`; `alcance()` mostra os quadrados que a ferramenta pega.
- **Fotos dos itens** em `public/recanto/fotos/<grupo>-<id>.webp` (76 arquivos, 0,5 MB), tiradas dos modelos por `scripts/recanto-fotos.js`. Móvel, bicho, máquina, ferramenta, enfeite, construção ou morador novo precisa da sua: o teste acusa se faltar.
- Na aba Cores, a janela da casa fica de lado, para ver a mudança na hora.
- Space e Enter agora apertam o botão em foco em qualquer janela do Recanto.
- O estilo antigo dessas janelas saiu de `runtime.css` (115 linhas).

**Pega-pega** (`src/recanto/chicken-chase.js`, `RECANTO_CHASE`): era dentro do cercado, com 25 s e 3 galinhas, e elas prendiam nos fardos e deslizavam paradas. Agora todas fogem pelo miolo da fazenda, com 60 s e 🪙 20 por galinha.

- Elas só aparecem aonde se chega a pé (`walkable`), desviam de tudo (`openWay`), correm mais devagar que a pessoa e cansam.
- Encostar pega; o botão de ação pega a até 2 m. Durante a brincadeira a pessoa sempre corre.
- Setas na borda da tela apontam as que não aparecem. Com uma janela aberta o tempo para; ao sair da fazenda, conta o que já foi pego.

**Jogos da vila** (`src/recanto/vila-jogos.js`): a tela era refeita a cada passo e engolia toques. Agora é montada uma vez.

- **Pesca:** saiu da janela no mesmo dia (§28.41).
- **Trio:** arrastar ou tocar, peças que somem e caem, e uma dica depois de 7 s parado. Fechar guarda a partida.
- **Memória:** as cartas viram e não precisa esperar as erradas desvirarem. Fechar guarda a partida.
- O limite de 🪙 200 por dia, somado, é o mesmo.

Conferido jogando com toques e teclado de verdade em 1280×720, 844×390 e 390×844: pega-pega do começo ao fim, Trio até a última troca e memória inteira. `tests/recanto-jogos.test.mjs` cobre as fugas, o Trio e as fotos. Não testado em celular de verdade. Peixes para vender e álbum continuam na proposta (`docs/AKAI-VILLE-PROPOSTA.md`).

### 28.41 · Pesca no mundo, no estilo do Minecraft (13/12/2026)

> **Substituída pela §28.57** (29/12/2026): lançar com força, luta com o peixe, cesto e álbum. O texto abaixo é o histórico.

Pedido do usuário: "queria que o de pescar fosse quase como a pesca no minecraft mesmo". A janela da pesca saiu; agora tudo acontece no lago da fazenda e no da vila, do píer ou da margem, virado para a água (`src/recanto/fishing.js`).

- **Um botão só:** lança a boia; com a linha na água, recolhe; quando a boia afunda, puxa. No computador vale o botão direito do mouse, Enter ou E; no celular, o botão de ação ou um toque em qualquer lugar da tela.
- **Passos:** `cast` → `wait` (2,5 a 8 s) → `trail` (um rastro de bolhas serpenteia até a boia, com a sombra do peixe) → `bite` (1,25 s para puxar) → `pull` → `show`. Quem deixa passar continua com a boia na água, e outro peixe vem. Tempos em `RECANTO_FISHING`.
- **O que sai** (`shared/recanto-fishing.js`): lambari, acará, tilápia, traíra (mais comum de noite), carpa, dourado, bota velha e concha dourada, de 🪙 5 a 🪙 80, dentro do limite de 🪙 200 por dia dos jogos. Média de 🪙 24 por fisgada. Depois do limite dá para continuar por diversão. Nada novo no save.
- **Inverno:** a boia abre um buraco no gelo.
- **Andar** com a linha na água pode; longe demais, ela se recolhe. Com uma janela aberta o tempo para. Não vale em visita.
- **Personagem:** `rod({ swing, pitch })` segura a vara na pose `Lantern` e aponta a vara a cada quadro; `rodTip()` diz onde começa a linha. Serve para qualquer corpo e skin.
- **Modelos:** vara, boia, seis peixes, bota e concha em `tools.glb` (209 KB, textura de 1024).

Conferido jogando no píer da vila e no da fazenda, no inverno, no verão e à noite, em 1280×720 (mouse) e 844×390 (toque). Não testado em celular de verdade.

### 28.42 · Onze skins refeitas a partir de fotos (14/12/2026)

Pedido do usuário: capacetes que pareçam os da profissão, usando imagem real como base, e fim das skins repetidas (bruxo, mago e galáxia eram quase a mesma). Um arquivo por skin em `scripts/blender/skins/`, com as peças comuns em `scripts/blender/gear_kit.py`. As fotos serviram só de estudo: nada delas entra no modelo.

| Skin | O que é agora |
|---|---|
| **Astronauta** | Capacete redondo com bolha de vidro, pala dourada, lanternas e câmera; touca por baixo, painel no peito, mochila de vida |
| **Piloto** | Capacete fechado de corrida com viseira, tira de patrocínio, entradas de ar e aerofólio; macacão com faixas |
| **Mergulhador** | Touca de neoprene, máscara com vidro, regulador com mangueira, cilindro, colete e nadadeiras |
| **Super-herói** | Máscara, emblema do raio, cinto, luvas e botas altas, capa de duas cores. Sem capacete |
| **Robô** | Cabeça de robô com tela no rosto, antenas, juntas sanfonadas e garras |
| **Gamer** | Headset com orelhas de gatinho e microfone, moletom com estampa de pixel, controle no cinto |
| **Cyberpunk** | Visor transparente sobre os olhos, jaqueta amarela e preta com luz, braço mecânico |
| **Bruxo e bruxa** | Chapéu torto com remendo e cogumelos, vassoura nas costas, poções; saia rasgada com meia listrada nela |
| **Mago das estrelas** | Cone azul com constelações de verdade, lua na ponta, mozeta, grimório |
| **Galáxia** (lendária, 🪙 5.000) | Realeza do cosmos: coroa com planetas, órbitas em volta da cabeça, nebulosa que se move no tecido |
| **Galáctico** (agora lendária, 🪙 4.200) | Cavaleiro das estrelas: elmo aberto com asas de cometa, portal com nebulosa nas costas, armadura de pérola |

- **Vidro:** capacete, visor e máscara são uma quinta peça do modelo (`visor`), transparente, com reflexo. **Cosmos:** tom novo no material, com nebulosa e estrelas animadas (`character-elo.js`).
- **Correção:** bota larga que passava do meio do corpo ganhava osso da outra perna e virava tira. Agora cada bota é de uma perna só (`recanto-painted.mjs`).
- Os moldes antigos saíram de `collections_elo.py`, `headwear.py` e `atelier.py`. As fotos da loja foram refeitas.

Conferido em fotos: correndo, sentando, dançando e acenando, e com cabelo comprido, black power, véu, barba e óculos. Não testado em celular de verdade.

### 28.43 · Cor nos móveis e prévia de piso e parede (14/12/2026)

- **Cor dos móveis:** com o móvel na mão ou escolhido, o botão **Cor** abre 21 cores prontas e uma livre. Cada um dos 44 móveis tem de 1 a 4 partes (por exemplo retalhos e madeira, na cama). É de graça e dá para voltar à cor de origem.
- **Como funciona:** `shared/recanto-house-dyes.js` diz onde cada parte está na pintura; o material troca a cor e mantém o sombreado e o desenho (`painted.js`, `dyedMaterial`). Nos móveis de luz, o vidro acende na cor nova. No save, o item da casa ganha `c`. As Rules não mudam.
- **Guardar** um móvel pintado na caixa faz ele voltar à cor de origem, e o jogo avisa.
- **Prévia:** nas cores da casa, a câmera vai para o cômodo (ou para fora, na fachada e no telhado) e cada toque já pinta a casa de verdade ao lado da janela. **Voltar como estava** desfaz tudo o que foi mexido desde que abriu. Antes a cor só aparecia depois de fechar, porque o jogo para de desenhar com janela aberta.

### 28.44 · Conversas e pedidos dos moradores (14/12/2026)

Pedido do usuário: conversa de verdade na Akai Ville, com missões "como em jogos de pokemon", o pedido na fala e a recompensa logo embaixo. A janela do morador saiu.

- **Conversa:** o morador para, vira para você, a câmera chega perto dos dois e a fala aparece letra por letra numa caixa embaixo, com um som na altura da voz de cada um. Toque, Espaço, Enter ou E avançam; as teclas 1 a 9 ou as setas escolhem a resposta; Esc sai. O jogo continua vivo atrás.
- **O que se fala** (`shared/recanto-vila-falas.js`): apresentação no primeiro encontro, cumprimento pela hora do dia, 6 assuntos por morador com 2 ou 3 respostas e reações, presentes e despedida. Cada um tem o seu jeito, como no desenho da proposta.
- **Pedidos** (`shared/recanto-vila-missoes.js`): cada morador tem uma história de 5 capítulos, um pedido por dia, e depois pedidos que se repetem com a cultura da estação. Três tipos: trazer itens, levar uma encomenda a outro morador (que também responde) e fazer algo (regar, arar, colher, comer, pescar ou jogar). Na pergunta aparecem o pedido e a recompensa: moedas, corações e, às vezes, sementes. Dá para perguntar o motivo e recusar sem perder nada.
- **Sinais:** ❗ sobre quem tem pedido novo e ✓ sobre quem está esperando você entregar ou contar. Os pedidos aceitos aparecem também em **Pedidos do dia**.
- **Amizade:** conversa do dia vale ¼ de coração, presente ¼ (ou ½ se for o preferido), capítulo 1 inteiro e pedido repetido ½. Antes dava para encher os 5 corações num dia. Quem já tinha corações continua com eles.
- **No save**, dentro de `vila`: `f` passa a ter quartos e `r[id]` guarda `{ n: capítulo, s: passo, p: feito, k: item, g: quantos, d: dia }`. As Rules publicadas já aceitam.
- **Arquivos:** `conversa.js` (caixa de diálogo, serve para outros lugares), `vila-conversas.js` (o que acontece na conversa), `styles/conversa.css`.

Conferido com cliques e teclado em 1280×720, 844×390 e 390×844: apresentação, pedido aceito, entregue e pago, presente, encomenda da Lina para o Ivo e pedido de regar. Testes em `tests/recanto-vila-missoes.test.mjs` e `tests/recanto-house-dyes.test.mjs`. Não testado em celular de verdade.

### 28.45 · Moradores refeitos no Blender e a rotina de cada um (14/12/2026)

Pedido do usuário: "Rotina dos moradores, inclusive podemos refazer eles no blender e corrigir o defeito q vc viu sobre a orelha".

- **Visual:** Lina, Téo, Nami, Ivo e Cora têm roupa, cabelo e acessórios próprios, desenhados em `scripts/blender/villagers/<id>.py` com peças comuns em `folk_kit.py`. Saem em `npc-<id>.glb` (256 a 419 KB cada, baixados junto com a vila) e usam o mesmo esqueleto e as mesmas animações das skins. Refazer: gerar no Blender com `scripts/blender/make.py` e montar com `scripts/recanto-painted.mjs`. As fotos das janelas (`fotos/morador-*.webp`) foram refeitas.
- **Rotina** (`shared/recanto-vila-rotina.js`): de 6 a 10 etapas por dia para cada um, com hora, lugar, tarefa e o que leva no caminho. Depende só do relógio do jogo: quem entra agora e quem já estava veem a mesma cena, em qualquer aparelho. Nada vai para o save.
  - Lina rega os canteiros, vende na feira, colhe flores, toma chá com a Cora e leva flores ao Ivo.
  - Téo assa, leva pão à estalagem e à feira, e corre de volta ao forno ao meio-dia e às 18h.
  - Nami pesca sentada na beira do lago, com vara, linha e boia, e leva peixe ao Téo no fim da tarde.
  - Ivo martela na bigorna com faísca e som, cuida da fogueira, e de madrugada rega escondido as flores da Lina.
  - Cora varre a varanda, serve chá na ferraria e na feira, e recebe a Lina na mesa de chá.
  - À noite os cinco se sentam na fogueira.
- **Entre eles** (`shared/recanto-vila-papos.js`): seis encontros com hora marcada (pão, chá, banca, mesa, peixe, flor), com três conversas cada um, uma por dia do jogo; 12 conversas na fogueira; e pensamentos soltos conforme a tarefa. Tudo em balão sobre a cabeça, com até 46 letras.
- **Caminhos** (`src/recanto/vila-caminhos.js`): a vila vira uma grade de 0,25 m e a busca (A*) contorna paredes, árvores e bancas, preferindo as estradas. Se alguém estiver na frente, o morador espera.
- **Em cena** (`src/recanto/vila-moradores.js`): carrega, anda, senta, trabalha, fala e para quando você conversa. `vila.js` só pergunta quem está perto.
- **Conversa:** a câmera escolhe o lado livre, para não ficar atrás de poste, parede ou caixote, e mostra o rosto de quem está sentado. O pedido e o quadro de pedidos dizem onde a pessoa está agora ("O Ivo agora está na ferraria").
- **Mudar a rotina:** editar `VILLAGER_ROUTINE` e `VILA_PLACES`. `tests/recanto-vila.test.mjs` confere se as 24 horas estão cobertas, se ninguém divide o mesmo lugar, se os encontros acontecem e se as falas cabem no balão.
- **Orelha no véu:** a orelha furava o tecido do hijab. O corte do véu em `scripts/characters/head.mjs` foi refeito, e o `head-hijab.glb` também.

Conferido no navegador: um dia inteiro do jogo acelerado, sem salto, sem atravessar parede e com a mesma cena ao entrar no meio; conversas, presente, pedido e encomenda com cliques em 1280×720 e 844×390, e a câmera da conversa também em 390×844; feira, mural, Trio, Memória e pesca continuam funcionando. Cerca de 60 quadros por segundo no Alto, no computador. Não testado em celular de verdade.

**Fumaça das chaminés (corrigida com o ok do usuário):** nunca aparecia na vila, porque o desenho em `src/recanto/fire.js` tinha um `#include` no meio da linha, que o three não troca, e por isso não compilava, sem aviso na tela. Agora sai da estalagem, da padaria e da ferraria, mais fraca à noite, com 10 bolinhas por chaminé para o rastro ficar contínuo. `tests/recanto-vila.test.mjs` procura esse erro em todos os desenhos de `src/recanto/`. Conferida de dia, no fim da tarde e à noite, no Alto e no Baixo.

### 28.46 · Salvar a fazenda antes de exigir atualização (14/12/2026)

O verificador Android dispara a gravação local da fazenda e inicia o envio à conta antes de abrir a tela obrigatória. Em visita, também grava os dados locais da pessoa que visita. A publicação e a ativação da versão mínima seguem o plano do APK.

### 28.47 · Ultra adaptativo (14/12/2026)

O Ultra acompanha os quadros desenhados, desce pelos degraus sem recriar o jogo e volta ao Alto após permanecer lento no último. Configurações deixam tentar de novo após uma falha. O atalho de desenvolvimento window.__recanto.debugBench({ width, height, night, frames }) mede a cena parada. A tabela da Radeon integrada está no changelog da V37.

### 28.48 · Recanto ao vivo: presença do par (14/12/2026)

O navegador pede um bilhete ao Worker e abre a sala privada pelo subprotocolo WebSocket. Cada pessoa publica a posição apenas quando muda, em até oito mensagens por segundo, e o segundo personagem aparece no mesmo lugar. O painel do par mostra onde ele está, controla convites e evita trocar de fazenda ao mesmo tempo. No Sandbox, Simular parceiro ao vivo cria um par que anda e acena no aparelho. A visita tradicional continua disponível durante falha de conexão ou enquanto a chave RECANTO_LIVE estiver desligada.

### 28.49 · Recanto ao vivo: jogar na mesma fazenda (14/12/2026)

O protocolo leva comandos de trabalho ao aparelho do dono, que verifica a área alcançada, o estado anterior, o estoque e o momento da colheita. A interface da visita anima o gesto e espera a confirmação do dono antes de aplicar estoque e energia. O dono envia só o que mudou, preservando o regador, os pedidos e os dados pessoais de cada conta. Os comandos da visita cobrem campo, ração, carinho, produtos, máquinas, caixa de venda e comida. Compras, obras e decoração ainda pertencem ao dono. O bônus do casal é de 25% na velocidade de recuperação de energia enquanto compartilham a fazenda.

### 28.50 · Recanto ao vivo: momentos a dois (14/12/2026)

Os gestos do casal foram refeitos em 29/12/2026 (§28.56). A cabine da vila abre dois lugares quando o par está nela. No lago, o dono replica a posição dos animais da fazenda em até duas mensagens por segundo. Cada pescador recebe suas próprias moedas ao puxar a linha.

### 28.51 · Recanto ao vivo: compras e edição da fazenda (14/12/2026)

A visita pode usar a loja, as placas de obra, o quintal e o editor de interiores enquanto compartilha a fazenda. O aparelho do dono confere a posição, os preços e o estado anterior antes de aplicar o comando. Móveis e acabamentos passam pelas mesmas regras de colisão e de acesso dos cômodos. A troca de modelo pede a casa vazia. Escolhas pessoais, como o guarda-roupa do personagem, ficam em cada conta.

### 28.52 · Auditoria: dois aparelhos, cenário fora da tela e visita (28/12/2026)

**Gravação (`src/recanto/farm-sync.js`, `createFarmWriter`).** Cada aparelho sabe qual versão da fazenda (`updatedAt`) viu por último na conta. Depois de 20 s sem uma gravação confirmada, a seguinte relê a conta na mesma transação: versão desconhecida quer dizer que outro aparelho gravou, então ele não grava e o jogo reabre com a escolha "Duas fazendas". Ao voltar para o jogo, `look()` faz a mesma conferência: sem nada pendente, abre direto a fazenda mais nova. `nextVersion` nunca repete nem volta um número, mesmo com o relógio atrasado. O que grava a fazenda por fora (o câmbio, no Worker) precisa devolver `updatedAt` e avisar com `saver.know(updatedAt)`; sem isso, a própria gravação parece ser de outro aparelho.

**Cenário repetido (`src/recanto/instance-cull.js`).** Tudo o que passa por `makeInstanced` entra sozinho no corte: antes de cada desenho, só as cópias que aparecem, ou que fazem sombra no que aparece, vão para a placa de vídeo. A conferência roda quando a câmera anda meio metro ou gira 1,5 grau, com folga de 1,5 m. Quem mudar as matrizes ou a quantidade de um lote por fora de `setItems` precisa chamar `trackInstances` de novo. Para mostrar menos cópias, como o capim, use `limitInstances`, e não `mesh.count`. Um lote que se mova sozinho não é acompanhado (hoje nenhum se move).

**Visita.** `is-joined` no `.recanto-root` marca que os dois estão na mesma fazenda ao vivo. Só nesse caso a visita vê moedas, energia, barra de itens e decoração.

### 28.53 · Moradores leves, móveis sob demanda e chegada na vila (28/12/2026)

**Modelo leve (`src/recanto/character-light.js`).** Usa os mesmos pontos do boneco e só troca a lista de triângulos, então pele, roupa e animação continuam iguais. É feito no aparelho com o simplificador que vem no three (43 KB, baixado só na vila). `character.lighten()` prepara e `character.setFar(true)` liga. A troca fica em `vila-moradores.js`: além de 10,5 m da câmera usa o leve, e abaixo de 9,5 m volta o inteiro. Para outro personagem usar, basta chamar as duas funções.

**Móveis (`house.js`).** `house.ready` diz se chegaram, `house.furnished()` espera por eles e `house.preload()` só começa a baixar. Quem precisar do tamanho de um móvel tem de conferir `house.ready` antes: sem o modelo, todo móvel parece ocupar um quadrado.

### 28.54 · Caixa de venda com escolha (28/12/2026)

- **Regras:** `shared/recanto-sale.js`. `saleList(inv)` diz o que tem preço, e `sellItems(farm, picks)` vende. Sem `picks`, vende tudo. Se um item da lista não existe mais naquela quantidade, não vende nada.
- **Janela:** `src/recanto/sale-box.js`, estilo `.is-venda` em `balcoes.css`. Mudar a quantidade atualiza só o item e o rodapé. A janela inteira só é redesenhada quando o estoque ou as moedas mudam.
- **Fazenda do par:** o comando é `{ kind: 'sell-some', items: [[chave, quantidade]] }`. O nome é novo de propósito: a versão antiga ignoraria uma lista dentro de `sell` e venderia tudo. "Vender tudo" continua usando `sell`.

### 28.55 · Usar os móveis: sentar e dormir (29/12/2026)

- **Regras (`src/recanto/house-seats.js`, sem three.js):** `HOUSE_SEATS` lista os móveis, com a altura do assento (`y`), onde fica o quadril (`z`) e um lugar por pessoa (`at`). Para outro móvel dar para usar, basta uma linha ali, com a altura medida no modelo já posto na casa. `pickSeat` escolhe o móvel que está na frente da pessoa, a até 0,7 m.
- **Sono:** `SLEEP_SECONDS` 6, `SLEEP_ENERGY` 50, `SLEEP_EVERY` 4 h. `restStep` devolve `half` (dormiu só) ou `full` (os dois na mesma cama por 6 s). Quem já dormiu sozinho e recebe o par na cama completa até encher.
- **No jogo (`src/recanto/house-rest.js`):** botão, avisos, câmera mais perto, "zZ" e a hora de levantar.
- **O que grava:** `stats.slept`, a hora do último sono, na fazenda **da própria pessoa**, mesmo quando ela dorme na casa do par.
- **Ao vivo:** a posição leva `rest: 'lie'` ou `'sleep'`, aceito só junto de `motion: 'sit'`. `liveMessage` descarta campo que não conhece, então **o Worker precisa ser publicado antes da web**. Uma versão antiga mostra a pessoa sentada na cama.
- **Pose (`character-gltf.js`):** `lie(on, asleep)` tomba o boneco em volta do quadril e estica as pernas no meio do caminho. Os tempos ficam em `LIE`.

### 28.56 · Gestos do casal: abraço, beijo, dança e mãos dadas (29/12/2026)

- **Convite (`src/recanto/live-gestures.js`):** as duas pontas trocam `ask` → `yes` → `end`. O `yes` leva `at: [x, z, x, z]` (quem convidou vem primeiro), e os dois partem desse lugar combinado. Um `yes` que chega sem convite aberto é respondido com `end`, para ninguém ficar no gesto sozinho.
- **Movimento (`src/recanto/pair-motion.js`, sem three.js):** a cena é só uma conta de tempo e lugar de partida. Cada aparelho calcula os dois bonecos, então nada precisa ser enviado durante o abraço, o beijo e a dança. Mãos dadas é diferente: quem guia anda, e o outro segue a posição recebida.
- **Poses (`src/recanto/partner-pose.js`):** `poseCouple(boneco, cena, eu, par, primeiro)` mexe nos ossos depois da animação. As distâncias valem para todos os corpos, cabelos e skins; quem mudar uma deve olhar também fantasias de cabeça grande.
- **Na tela (`src/recanto/couple.js`):** câmera, corações, energia, "Aqui não cabe" e a hora de encerrar. A câmera respeita a altura mínima de dentro de casa (`minPitch`); sem isso ela não voltava ao normal.
- **O que grava:** `stats.paired`, o dia do último gesto que deu energia (`PAIR_ENERGY`, 20), na fazenda **da própria pessoa**, mesmo em visita.
- **Entre versões:** o `oi` leva `gestures: true`. Sem essa marca, o par recebe "precisa atualizar o Elo". **O Worker precisa ser publicado antes da web**, porque o antigo descarta a marca.
- **Continua desligado** por `LIVE_EMOTES_ENABLED`: os gestos de uma pessoa só (acenar etc.) e as mãos que se juntam sozinhas no banco do lago.

### 28.57 · Pesca de verdade: lançar, lutar e mostrar o peixe (29/12/2026)

Pedido do usuário: "queria que fosse uma pesca de vdd, como no minecraft apenas como exemplo". Desenho jogável aprovado: `../desenhos/pesca-de-verdade.html`.

**Como se joga,** com um botão só (o de ação, a tela, E, Enter ou espaço):
1. **Lançar:** segurar e soltar. Quanto mais tempo, mais longe; passou do ponto, a força volta. O direcional mira.
2. **Esperar:** as sombras são os peixes do lago. A que chega na boia é o peixe que sai, do tamanho que se vê. Ela pode beliscar antes; puxar cedo assusta.
3. **Lutar:** segurar puxa, soltar afrouxa. Quando o peixe corre, puxar estica demais: a linha fica vermelha e arrebenta. Frouxa por mais de 3 s, o peixe se solta.
4. **Mostrar:** o personagem segura o peixe no tamanho certo, com nome, cm, peso e recorde.

| Peixe | Tamanho (cm) | Vale em média | Onde e quando |
|---|---|---|---|
| Lambari, Acará, Tilápia | 8–15, 12–22, 18–34 | 🪙 15, 20, 25 | sempre |
| Traíra | 25–45 | 🪙 30 | sempre, mais comum de noite |
| Carpa, Dourado | 30–60, 35–70 | 🪙 40, 60 | sempre |
| Piau, Truta | 20–38, 25–50 | 🪙 35, 45 | outono; inverno |
| Bagre | 30–65 | 🪙 45 | de noite |
| Tucunaré | 35–70 | 🪙 65 | verão, de dia |
| Pintado | 60–110 | 🪙 110 | de noite, no fundo do lago |
| Pirarucu | 90–160 | 🪙 250 | lendário, só na Akai Ville |

Também saem a bota velha (🪙 5) e a concha dourada (🪙 80). Um peixe vale de 0,8 a 1,4 vez a média, conforme o tamanho.

- **Iscas:** minhoca (aparece ao arar, 55% por quadrado, e ao colher, 20%) e milho da roça. Sem isca também se pesca, mais devagar e com peixes menores. A isca é gasta quando o peixe sai ou quando a linha arrebenta.
- **Varas:** bambu, fibra (🪙 1.800) e carbono (🪙 6.000). As melhores lançam mais longe e a linha aguenta mais.
- **Energia:** 4 por peixe fisgado, no lugar do limite de 🪙 200 por dia (que continua para o Trio e a Memória). Sem energia dá para pescar, mas o peixe volta para o lago. Ele conta no álbum.
- **Duração da luta** (simulada, vara de bambu): lambari 2 s, 30 cm 6 s, dourado de 70 cm 22 s. Um pirarucu de 160 cm leva cerca de 29 s no bambu e 19 s no carbono.
- **Inverno:** a boia abre um buraco no gelo e a luta é nele.

**No código:**

| Arquivo | O que tem |
|---|---|
| `shared/recanto-fishing.js` | espécies, iscas, varas, valor, cesto e álbum |
| `src/recanto/fishing.js` | os passos, a câmera e o botão |
| `src/recanto/fishing-fight.js` | a luta, só contas; o peixe dá a volta no barco e no píer (`fightAngle`) |
| `src/recanto/fishing-shoal.js` | os seis peixes que nadam no lago |
| `src/recanto/fishing-line.js` | a vara que enverga e a linha que muda de cor |
| `src/recanto/fishing-water.js` | sombras, anéis, respingos e o buraco no gelo |
| `src/recanto/fishing-ui.js`, `src/styles/pesca.css` | barra, anel de força, ficha e caixa de pesca |
| `src/recanto/live-fishing.js` | o que o par vê |

- **O que grava:** tudo em `inv`, com chaves `item:`: `item:minhoca`, `item:vara` (nível) e `item:peixe_<id>`, um número só com quanto valem, quantos são e o recorde (`readCatch`). As versões antigas guardam chaves `item:` sem conhecer, então abrir a fazenda nelas não apaga nada. Rules não mudaram.
- **Vender:** na caixa de venda. O preço mostrado é a média dos que estão no cesto; `saleTotal` dá a soma certa.
- **Em visita:** os peixes, as iscas, a energia e a vara são de quem pesca, na fazenda **da própria pessoa**. Se a sala ao vivo cair no meio da luta, a pesca continua.
- **O par vê** a vara envergando, a cor da linha, a sombra e os saltos do peixe na luta, e o peixe na mão. Os outros peixes do lago não são os mesmos nas duas telas. Campos novos em `liveFishing`: `rod`, `pull`, `cm` e `prey`.
- **O Worker precisa ser publicado antes da web:** o antigo descarta esses campos e não conhece os peixes novos.
- **Quem joga na RC21** vê a vara, a linha e a boia do par, mas não as espécies novas.
- **Modelos:** seis peixes e duas varas em `scripts/blender/tools.py` (`tools.glb` foi de 257 para 363 KB). Fotos das janelas em `public/recanto/fotos/` (`peixe-*`, `vara-*`), feitas por `scripts/recanto-fotos.js`.

### 28.58 · Vender peixes: feira, Nami, presentes, mural e o par (29/12/2026)

Desenho aprovado em `../desenhos/vender-peixes.html`. Publicado na web em 29/12/2026 (Worker `14c41d8c`, `d01d9f0`) e em 30/12/2026 no APK RC23.

| O quê | Regra |
|---|---|
| Feira | três peixes por dia: +50%, +25% e −20%; os outros pagam o valor da caixa. O peixe do dia não repete na mesma semana. Só entram peixes que dá para pescar na estação, nunca o pirarucu |
| Pedido da Nami | um por dia. O tamanho pedido fica a 40% entre o menor e o maior da espécie. Só vale peixe pescado depois de aceitar. Paga 40 + 2 × o valor médio do peixe, 3 minhocas e ¼ de coração. O peixe continua no cesto |
| Preferidos | Lina: acará e concha. Téo: tilápia. Nami: carpa. Ivo: lambari e bota velha. Cora: traíra e concha. A bota só o Ivo aceita; os outros recusam e ela volta para o cesto |
| Mural | o quarto papel, trocado na segunda. Paga 3 vezes o valor médio dos peixes pedidos |
| Dar para o par | os dois no mesmo lugar, a até 4 m. O recorde e o álbum continuam de quem pescou |

A feira, a Nami e o mural saem do dia ou da semana: são iguais para os dois do casal.

| Arquivo | O que tem |
|---|---|
| `shared/recanto-peixaria.js` | todas as regras acima |
| `shared/recanto-vila-falas.js` | falas de presente e da Nami (`FISH_GIFT_LINES`, `NAMI_FISH_LINES`) |
| `src/recanto/vila-feira.js` | a feira e o mural (saíram de `vila.js`) |
| `src/recanto/vila-peixes.js` | a conversa da Nami e a resposta ao presente |
| `src/recanto/fish-stall.js` | o gelo, os peixes e a placa da barraca |
| `src/recanto/live-gifts.js` | o presente entre os dois aparelhos |
| `src/recanto/balcao.js` | `passo` e `segurar`: o − e o + usados pela feira e pela caixa de venda |

- **O que grava:** `item:pedido_nami` e `item:mural_peixe`, um número cada, em `inv`. As versões antigas guardam sem conhecer, e as Rules não mudam. Com tudo o que existe hoje, o inventário cabe nas 64 chaves (há teste).
- **O presente pela sala ao vivo:** `{ t: 'gift', step: 'give' | 'got' | 'no' }`. Quem dá espera até 4 s pela resposta e só então tira o peixe do cesto. Quem recebe confere o peixe no catálogo, com o tamanho batendo com o crescimento, e não conta o mesmo pedido duas vezes. O aparelho avisa que sabe receber com `gifts: true` no `oi`; sem isso, o botão não aparece.
- **Se a resposta se perder** depois de o par guardar o peixe, os dois ficam com ele. Foi a escolha para nunca sumir com um peixe.
- **Quem recebe no meio de uma pesca** vê só um aviso, sem perder a luta.
- **Câmera da pesca:** `openSide` (em `fishing-fight.js`) troca o lado quando um telhado ou uma parede tapa a pessoa. `seenFrom` (em `game.js`) olha também os telhados, em que a câmera normal não para.

### 28.59 · O começo do jogo e a vila a dois (30/12/2026)

Desenho aprovado em `../desenhos/comeco-do-jogo.html`. Publicado em 30/12/2026 na web (Worker `bb621684`, `fbab8c6`) e no APK RC24. Objetivo: a pessoa entender sozinha o que fazer, como ganhar moedas e que existem roupas.

**Casa mobiliada e presentes**

| O quê | Regra |
|---|---|
| Fazenda nova | a casinha já vem com geladeira, fogão, cama de casal e guarda-roupa, encostados na parede do fundo |
| Quem já jogava | recebe em "Guardados" só o que não tem (qualquer cama vale como cama), uma vez por fazenda |
| Aviso no jogo | janela "Você ganhou N móveis!" com "Colocar agora" (entra na casa e abre Guardados) e "Depois". Enquanto faltar algum, o cartão do canto mostra "Coloque seus N móveis novos". O × dispensa |
| Primeira roupa | ao abrir o guarda-roupa pela primeira vez, a pessoa escolhe 1 de 3. Quem já tem alguma roupa não ganha outra |
| Geladeira | lista a comida, da mais barata à mais cara, e a energia de agora. O fogão cozinha desde a §28.60 |

**Objetivos no lugar do tutorial:** um cartão no canto, um de cada vez, com seta na borda da tela ou pino em cima do lugar. São 12: colher, vender, plantar 9 trigos, pescar 2 peixes, trocar de roupa, plantação 4×4, Nami, visita, pedido do dia, plantação 5×5, um coração na vila e galinheiro. Os quatro primeiros pagam 10 moedas; depois vêm uma roupa, 4 sementes e 5 minhocas. Quem já joga começa no primeiro que ainda não fez. O × recolhe o cartão num botão 🎯. O tutorial antigo só abre por Configurações.

- **Seta e cerca:** `fenceRoute` contorna a cerca e entra pela porta mais perto. A plantação ganhou uma entrada do lado da casa.
- **Relógio:** no alto fica o tempo da próxima colheita, e tocar nele leva até lá.
- **Loja:** no objetivo de plantar, o trigo vem marcado com a quantidade que falta e o preço. A loja e a caixa fecham sozinhas quando a parte do objetivo acaba.
- **Pedidos do dia:** com a plantação 3×3, o pedido de colheita usa uma cultura do começo (minutos, não horas).
- **"Como ganhar moedas":** tocar nas moedas abre o painel, com o que rende cada coisa e "Me leve". Os números saem das regras do jogo.

**Akai Ville a dois**

| Caso | O que acontece |
|---|---|
| Na placa, com o par no jogo | aparecem "Ir com [par]" e "Ir só eu". Vale também durante a visita |
| Convite | o par recebe onde estiver, com 20 s para responder. Recusar não muda nada para ninguém. Com uma janela aberta, vem um aviso e o convite espera ela fechar |
| Sim | os dois chegam lado a lado. O mundo é o da fazenda onde o convite foi feito, e um aviso diz de quem |
| Corações, missões, bolsa e moedas | são de cada um: quem estava visitando abre a vila pelo próprio jogo |
| Volta | cada um volta para a fazenda onde estava. Quem visitava volta para a fazenda do par, na placa. Um pode sair e o outro ficar |
| Par com o Elo antigo, fora da tela ou já na vila | só aparece "Ir para Akai Ville" |

- **Pela sala ao vivo:** `{ t: 'trip', id, step: 'ask' | 'yes' | 'no', place }`, e `trips: true` no `oi`. O Worker antigo descarta os dois: sem o Worker novo, o "Ir com" não aparece. **O Worker sai antes da web.**
- **Os dois convidam juntos:** já é um sim, e o convite de código menor decide o mundo, igual nos dois aparelhos.
- **O que grava:** só em `stats` (`kit`, `news`, `gift`, `goal`, `did`, `small`), que as Rules já aceitam. Nada muda nas Rules.

| Arquivo | O que tem |
|---|---|
| `src/recanto/starter-kit.js`, `gifts.js` | os móveis e a roupa de presente; as janelas |
| `src/recanto/goals.js`, `guide.js` | os objetivos e o caminho pela cerca; o cartão, a seta, o pino e o relógio |
| `src/recanto/earnings.js`, `earn-panel.js` | as contas e o painel "Como ganhar moedas" |
| `src/recanto/fridge.js` | a geladeira |
| `src/recanto/live-trip.js` | o convite para a vila |
| `src/styles/comeco.css` | o visual de tudo isto |

### 28.60 · Cozinhar no fogão e jantar a dois (30/12/2026)

Desenho aprovado em `../desenhos/cozinhar-no-fogao.html`. Publicado em 30/12/2026 na web (Rules, Worker `72c3497b`, `c053228`) e no APK RC25. Objetivo: dar uso ao fogão que toda casa já tem e uma razão para pescar e plantar coisas diferentes.

**Regras**

| O quê | Regra |
|---|---|
| Onde | perto do fogão, dentro de casa, aparece "Cozinhar". Abre o caderno |
| Caderno | as 12 receitas aparecem desde o começo, sem nada secreto nem à venda. As que dá para fazer agora ficam verdes; nas outras, a ficha diz o que falta, onde conseguir e leva até lá |
| Panela | 8 segundos, dois toques nas marcas. Acertar os dois dá o prato caprichado (+25% de energia, mesmo preço). Errar não estraga nem gasta nada a mais |
| Quantidade | até 5 pratos iguais de uma vez, com uma panela só |
| Energia | o dobro da energia crua dos ingredientes |
| Preço | o valor dos ingredientes +10%. Cozinhar rende energia, não dinheiro |
| Primeira vez de cada receita | 10 moedas |
| Peixe | qualquer um do cesto; sai primeiro o que vale menos. Bota, concha e produto dourado não vão para a panela |

| Prato | Leva | Energia (caprichado) | Vende por |
|---|---|---|---|
| Pão caseiro | 3 trigos | 12 (15) | 17 |
| Geleia de amora | 3 amoras | 18 (23) | 26 |
| Bolinho de arroz | 2 arroz | 20 (25) | 29 |
| Peixe empanado | 1 peixe, 2 trigos | 23 (29) | 33 |
| Salada da horta (primavera) | 1 alface, 1 cenoura | 40 (50) | 72 |
| Macarrão ao molho (verão) | 2 trigos, 1 tomate | 38 (48) | 88 |
| Sopa de abóbora (outono) | 1 abóbora, 1 cenoura | 84 (105) | 286 |
| Risoto de cogumelo (inverno) | 2 arroz, 1 cogumelo | 60 (75) | 150 |
| Omelete | 2 ovos | 48 (60) | 99 |
| Bolo de milho | 1 milho, 1 ovo, 1 trigo | 64 (80) | 160 |
| Torta de maçã | 2 maçãs, 1 trigo | 44 (55) | 94 |
| Pizza | 2 trigos, 1 tomate, 1 queijo | 88 (110) | 506 |

**Onde o prato aparece:** nas mãos ao sair do fogão ou quando escolhido na barra de itens, no alto da geladeira e na caixa de venda.

**Jantar a dois**

| Caso | O que acontece |
|---|---|
| Os dois perto, na mesma casa e com a versão nova | "Comer com [par]" aparece no prato pronto e na geladeira. O par recebe o convite na mesma faixa do abraço |
| Sim | um prato só serve os dois, e cada um ganha a energia inteira |
| Agora não, ou sem resposta | o prato continua guardado |
| Mesa com duas cadeiras viradas para ela, a até 6 m | os dois sentam, o prato vai para a mesa e a câmera chega perto, de lado. Vale a mesinha e a mesa grande, com as cadeiras frente a frente ou em canto |
| Sem mesa | comem em pé |
| Visita | quem visita usa o fogão da casa com a própria mochila. O prato, o caderno e as 10 moedas são de quem cozinhou |
| Par com a versão antiga | o convite não aparece; cozinhar e comer sozinho funciona |

- **Como a pessoa descobre:** quem está começando ganha o objetivo "Faça seu primeiro pão", antes do "Visite a fazenda do seu amor". Quem já passou desse ponto e nunca cozinhou vê uma vez a janela "Seu fogão agora cozinha!", com "Me leve até lá" ou, se o fogão estiver em Guardados, "Abrir Guardados".
- **Câmera do jantar** (`tableShot`): fica do lado sem parede nem móvel no meio; sem espaço, gira um pouco, passa para o outro lado e só então chega mais perto. O prato fica na beira do tampo do lado da câmera (`platePlace`), para o bule não ficar na frente.
- **Porta de casa:** fica fechada para quem está sentado perto dela (`doorOpens`). Aberta, ela entrava na frente da câmera.
- **O que grava:** os pratos em `inv['item:prato_<receita>']` (com `_bom` no caprichado) e o caderno num número só, `inv['item:receitas']` (cada receita é uma casa em base 3). As versões antigas guardam os dois sem conhecer. Receita nova entra sempre no fim da lista. O objetivo usa `stats.pao`.
- **Rules:** o inventário passou de 64 para 128 itens diferentes, porque os 24 pratos podiam encostar no limite e a fazenda pararia de salvar.
- **Pela sala ao vivo:** `{ t: 'meal', id, step: 'ask' | 'yes' | 'eat' | 'no', place, area, dish }`, e `meals: true` no `oi`. O Worker antigo descarta os dois. **Ordem de publicação: Rules, Worker, web e APK.**

| Arquivo | O que tem |
|---|---|
| `shared/recanto-cozinha.js` | receitas, pratos, caderno e as contas de cozinhar |
| `src/recanto/cook-book.js`, `cook-pan.js` | a ficha de cada receita; a agulha, as marcas e a cor da comida |
| `src/recanto/stove.js` | as telas: caderno, panela e prato pronto |
| `src/recanto/stove-scene.js`, `stove-shot.js` | a panela e os pratos em 3D; onde a pessoa e a câmera ficam, no fogão e na mesa |
| `src/recanto/kitchen.js` | junta tudo com o jogo e cuida do jantar |
| `src/recanto/live-meal.js` | o convite para comer junto |
| `src/recanto/house-seats.js` | `pickDinner`, `standBy`, `doorOpens`: a mesa, os lugares e a porta |
| `src/styles/cozinha.css` | o visual |

### 28.61 · O segredo do Recanto: o começo, o capítulo 1 e a surpresa do dia (30/12/2026)

Desenho aprovado em `../desenhos/segredo-do-recanto.html`. Programado na `feat/etapa5`; publicado em 30/12/2026 na web (Rules, Worker `336a14d2`, `34bb9d4`) e no APK RC26. Objetivo: dar uma pergunta para quem joga (quem mora na árvore?), uma razão para chamar o par e uma razão para voltar amanhã. Os capítulos 2 a 5 não estão programados.

**A história, passo a passo**

| Momento | O que acontece |
|---|---|
| Chegada de quem começa | a câmera segue o fio vermelho da árvore até a plantação pronta, e abre "Começar a jogar" |
| Primeira colheita inteira (9 pés) | uma faísca corre pelo fio até a árvore. Alguém bate de dentro |
| Quem já joga | não vê a chegada: na próxima vez que abrir, "Uma árvore apareceu na sua fazenda", e começa na batida |
| Na porta | a pessoa bate com toques; ele responde o mesmo número. Na segunda resposta, um papel passa por baixo da porta |
| Bilhete rasgado | cada um do casal acha uma metade, no próprio celular: uma tem a ordem dos desenhos, a outra tem os números |
| O par não achou a dele | "Chamar [par]" manda um aviso, uma vez por dia. Depois de 1 dia, a Cora acha a outra metade e entrega em Akai Ville |
| Sem par | a Cora já tem a outra metade |
| Senha | três grupos de batidas, na ordem do bilhete, com uma pausa entre eles. Errar recomeça, e a partir do segundo erro aparece uma dica. Cada casal tem a sua senha |
| O Nó | um novelo do fio vermelho. Cada um do casal faz uma das duas perguntas |
| Três pedidos | um pão (assado no fogão), um peixe do lago e um puxão no fio de cada um. São entregues na árvore, um de cada vez |
| O par não puxou o fio | depois de 1 dia, quem já puxou pode puxar pelos dois |
| Despertar | a árvore floresce, os lampiões acendem, e dá para entrar |
| Sala da árvore | os fios dos casais, o fio cortado e a tesoura com um martelo na lâmina. Fim do capítulo 1: "O capítulo 2 ainda está sendo escrito" |

**Surpresa do dia:** a partir do dia seguinte ao do primeiro bilhete, uma por dia, a mesma para o casal. São três, em três lugares, sem repetir em dias seguidos.

| Surpresa | Como | Dá |
|---|---|---|
| Garrafa no lago | pescar com a vara | um desafio curto para o casal e 5 minhocas |
| Galinha fujona | chegar perto andando; se correr, ela foge. Ela vem atrás da pessoa até a Cora | 3 ovos e um agrado da Cora |
| Estrela caída (só à noite) | esfriar com o regador e pegar | luminária de estrela, em Guardados. Depois de duas, 2 adubos da sorte |

Só um dos dois pega. "Deixar para [par] ver" avisa a outra pessoa. A surpresa só aparece na própria fazenda, e não durante uma visita.

**"Até já":** ao sair, um cartão mostra até três coisas que esperam a pessoa (a hora da colheita, a árvore, a surpresa). Sem nada para mostrar, o jogo fecha direto.

**Avisos no celular**

| Aviso | Quando |
|---|---|
| O segredo de vocês | o par achou a outra metade, chamou, abriu a porta, acordou a árvore ou deixou uma surpresa |
| Colheita pronta | a plantação inteira ficou pronta e a pessoa não está jogando |

- No máximo dois por dia para cada pessoa, e nenhum entre 22h e 8h (sai às 8h). Quem está jogando não recebe.
- Cada um tem a sua chave, nas notificações do Elo e em Configurações do Recanto. Quem já tinha desligado "Recanto" continua sem receber.
- O toque abre o jogo (`?abrir=segredo` já na porta da árvore, `?abrir=colheita`). No APK, isso só vale a partir da próxima versão: na RC25, o toque abre a tela inicial do Elo.

**Regras de dados**

- **O avanço é do casal e só o Worker grava:** `relationships/{casal}/recanto/segredo` (sem par, `userProfiles/{uid}/recanto/segredo`), pela ação `recanto.segredo` do `/recanto`. As Rules novas deixam o casal ler. Sem elas, a árvore responde "sem internet".
- **O que cada pessoa já viu** fica na fazenda dela, em `stats.seg` (0 a 6). A surpresa recebida fica em `stats.sur`. As Rules de hoje já aceitam os dois.
- **Troca de par:** a história volta para onde o casal novo está. O que a pessoa já viu não se perde se ela passar por um aparelho com a versão antiga.
- **Avisos:** ficam na sala do casal (`live-room.js`), que usa o próprio alarme. Não precisa de agendamento novo na Cloudflare.
- **Luminária de estrela em versão antiga:** o Elo de antes não conhece o móvel e tira do save ao gravar. Vale para quem joga em dois aparelhos com versões diferentes.
- **Enfeites na frente da árvore** (4,4 × 9,4 m) voltam para Guardados na primeira abertura, com um aviso depois que a história mostra a árvore.
- **Ordem de publicação: Rules, Worker, web e APK.**

**Desempenho:** as duas luzes da árvore custam de 3% a 4% no notebook. O número de luzes nunca muda durante o jogo: mudar congelava a tela por meio segundo.

| Arquivo | O que tem |
|---|---|
| `shared/recanto-segredo.js` | as regras: passos, senha, prazos, surpresa do dia e horário dos avisos |
| `shared/recanto-avisos.js` | as chaves e os links dos avisos |
| `cloudflare-worker/src/notices.js`, `push.js` | a fila de avisos do casal; o envio para os aparelhos |
| `src/recanto/segredo.js`, `segredo-roteiro.js` | as telas e a ordem da história; os textos e o que vem agora |
| `src/recanto/segredo-cena.js` e `segredo-{arvore,no,sala,achados,momentos,pecas}.js` | a árvore, o Nó, a sala e os vídeos em 3D |
| `src/recanto/surpresa.js`, `surpresa-regras.js`, `star-lamp.js` | a surpresa do dia e a luminária |
| `src/recanto/abrir.js`, `avisos.js` | abrir pelo aviso; marcar a colheita ao sair |
| `src/styles/segredo.css` | o visual |
