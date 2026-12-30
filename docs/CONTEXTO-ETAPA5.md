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
- **Commits:** mensagens em português, terminando com a linha `Co-Authored-By`. Push na branch da etapa. **Sem merge no `main` sem pedir.** (O `main` foi avançado para a V37 em 08/12, a pedido do usuário; isso valeu durante a publicação da V37; desde então a `feat/etapa5` segue à frente.)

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
| 10/12 | **Recanto bloco E1 + E2**: animações da UAL, ferramenta na mão, caixote, andar/correr, câmera livre, ver de frente, sentar e qualidade Ultra (§28 do RECANTO-DO-ELO.md) |

Testes no emulador (14/12/2026): **Worker 41/41, Rules 30/30**; sem emulador: **unitários 93/93** (`npm run test:unit`). O teste do Recanto (`userProfiles/{uid}/recanto/state`) também confere os pedidos do dia (`daily`).

## 3. Backlog

**13/12/2026 · Recanto no Blender.** Expansão aprovada e implementada. Fazenda de 62 × 62 m, vila de 50 × 50 m, trilhas, estalagem e três bancas no Blender (§28.29 e §28.30). A decoração fica no quintal original. Falta medir em celular físico e conferir visitas com dois aparelhos. Próximas fachadas a definir. Ver [mapa](MAPA-RECANTO.svg) e [Akai Ville viva](AKAI-VILLE-PROPOSTA.md).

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

## Onde paramos (10/12, notebook)
- **V37 publicada e `main` = `feat/etapa5`** (§8): Worker, índice do chat, web, APK 0.9.2-rc3 obrigatório (mínimo 43) e Rules da V37. Testes: Worker 41/41, Rules 27/27.
- **Login do APK com a chave nova (09/12):** o login do Google no APK 0.9.2-rc3 não entrava (escolhia a conta e voltava para o login), porque a chave nova não estava cadastrada no Firebase. Foram cadastradas no app Android `br.com.eloapp` a **SHA-1 `F6:FC:7B:12:4E:82:20:B8:83:04:AE:95:0A:5B:12:01:7B:EB:E8:6A`** e a **SHA-256 `13:D2:FB:5E:…:6F:C2`** da `elo-release.jks`, e o `android/app/google-services.json` foi baixado de novo (agora com 4 impressões digitais: debug `FA:5E:22…`, antiga `72:C7:C4…`, nova `F6:FC:7B…` e `63:89:F2…`). Não precisou gerar outro APK. **Toda chave nova de assinatura precisa ser cadastrada no Firebase antes de publicar o APK.**
- **Chave de assinatura:** a `elo-release.jks` fica fora do git (`android/*.jks`), com backup no Drive ("Elo - chave de assinatura (NÃO APAGAR)"). Ver SHA, de dentro da pasta do repositório: `keytool -list -v -keystore android\elo-release.jks -alias elo` (no notebook, o keytool fica em `Desktop\jdk-21.0.12.1\bin`; em casa, em `%JAVA_HOME%\bin`).
- **PC de casa:** repositório em `C:\Users\luisi\Projetos\Elo-app`, Node 26, Firebase CLI global, JDK 21 no `JAVA_HOME`, Android SDK para gerar APK, **Blender 4.5.17 LTS** em `C:\Users\luisi\Projetos\ferramentas\blender` (só para refazer skins e casas; `docs/RECANTO-DO-ELO.md` §28.27). O branch local `d3-correio-local` (versão de casa do D3) pode ser apagado.
- **Falta testar em aparelho:** visita de verdade entre duas contas no Recanto (portal, regar com carinho, presentes, bilhetes, notificação "Visita no Recanto"), o Recanto no celular e o teclado/piscadas no iPhone.
- **Recanto, bloco E (10/12, notebook):** E1 (animações, andar/correr, câmera livre, ver de frente) e E2 (qualidade Ultra) feitos e testados no Sandbox de ADM; depois, o boneco ganhou normais suaves e luz própria (§28.4); falta conferir no celular de verdade. Plano completo em `docs/RECANTO-DO-ELO.md` §28.
- **Recanto (10/12, notebook, continuação):** rosto desenhado, enxada de verdade, culturas rápidas (5/10/20 min), fazenda nova já plantada com "primeiros passos" e **Akai Ville** (E3: feira com preço do dia e mural com encomendas da semana). Testado no Sandbox de ADM. Detalhes em `docs/RECANTO-DO-ELO.md` §28.5–§28.7.
- ✅ **Rules e Worker para Akai Ville publicados em 10/12/2026** (do notebook, a partir de `bca31eb`; ver §8). O app também saiu no mesmo dia: web + APK 0.9.2-rc5 (§8).
- **Notebook:** Firebase CLI 15.39 instalado no Node da Área de Trabalho (`npm i -g firebase-tools`, fica em `Desktop/node-v24.20.0-win-x64`); logado no Firebase e no Cloudflare (Wrangler) com a conta do Elo. Emulador: `firebase emulators:exec --only firestore --project demo-elo "npm run test:worker && npm run test:rules"` com o JDK 21 no PATH.
- **Prioridade atual aprovada pelo usuário:** seguir no PWA/Capacitor; o React Native está pausado. O criador do Perfil foi dividido em abas, o guarda-roupa ganhou ajustes do rosto, a loja passou a oferecer 19 skins e o personagem tem movimento secundário das roupas (Alto/Ultra; desligável no Alto). E4 tem cinco moradores com rotina, amizade, presentes e pedidos pessoais; E5 tem o Trio; E6 inclui pesca, pega-pega com as galinhas e memória a dois em revezamento no mesmo aparelho. Esses blocos, E9 (cantinho de fotos), rosto e física leve aguardam validação no Sandbox/em aparelho; as Rules de E4/E5/E7 precisam de validação antes de publicar. E8 já tem a primeira leva de personalidades dos animais.
- **Atualização atual — E7, construção da fazenda (10/12):** a construção cobre o mapa jogável inteiro, com grade visível e encaixe de 0,5 m; a seleção tem uma célula mínima para as flores pequenas. Objetos colocados mantêm contorno e podem ser arrastados. **R** ou **Girar** rotaciona em 90°. Build conferido; falta validar visualmente no Sandbox/aparelho. Detalhes em `docs/RECANTO-DO-ELO.md` §28.8. Código e documentação ficam na branch `feat/etapa5`; **não publicar na `main`** sem pedir.
- **Android React Native (10/12, piloto pausado a pedido do usuário):** o APK 0.1.1/código 46 (`ELO-React-Native-contagem.apk`, 67,6 MiB) foi instalado e testado pelo usuário, funcionando corretamente. O piloto permanece em `mobile/`; a migração do app inteiro volta a ser PWA/Capacitor.

- **Save e câmbio (12/12, PC de casa):** o save na conta não trava mais e o câmbio avisa quando a fazenda não chegou à conta (detalhes no fim do `docs/CHANGELOG-V37.md`). **Rules novas publicadas em 12/12/2026** (§8): a conta já aceita o save da `feat/etapa5`. Falta repetir o câmbio no Sandbox de ADM.
- ✅ **Perda de fazenda: corrigida e publicada em 12/12/2026 (0.9.2-rc6).** Até a 0.9.2-rc5, um aparelho sem cópia local e com internet ruim criava uma fazenda nova e gravava por cima da que estava na conta. A correção (`farm-sync.js`, `farm-gate.js`, `loadFarm` e `createFarmSaver`) não depende das Rules novas. Detalhes no fim do `docs/CHANGELOG-V37.md`.
- ✅ **Publicação de 12/12/2026 (só essa correção, sem as novidades da `feat/etapa5`):** `main` em `b961150`, web pelo GitHub Actions e APK 0.9.2-rc6 (Release `v0.9.2-rc6`, `versionCode 46`, SHA-256 `AC6DA1F0…EE49`, 13.778.051 bytes). Rules e Worker não mudaram. Publicado sem teste em celular de verdade, por decisão do usuário: conferir quando der.
- **A atualização do APK não é obrigatória de verdade:** o `minimumVersionCode` (hoje 46) não é lido por `src/android/android-distribution-v36-12.js`, que sempre mostra "Agora não". Quem recusar continua na versão antiga, com o bug da fazenda.
- **`main` juntada na `feat/etapa5` em 12/12 (`bf30768`).** O próximo APK precisa de `versionCode` 47 ou maior.
- **Bugs do PC e da vila (12/12, PC de casa):** issues #3, #6, #8 e #9 corrigidas na `feat/etapa5`, ainda não publicadas (detalhes no fim do `docs/CHANGELOG-V37.md`). As pernas no ar ao plantar e colher também foram corrigidas. O cantinho de fotos também foi consertado (12/12, `docs/RECANTO-DO-ELO.md` §28.9).
- **Personagens novos (12/12, PC de casa):** o boneco próprio do jogo (proporção "jovem", escolhida pelo usuário, issue #10) está na `feat/etapa5`, não publicado. Cobre todo o guarda-roupa do avatar e os moradores. Falta ver num celular de verdade. Detalhes em `docs/RECANTO-DO-ELO.md` §28.16.
- **Skins (12/12, PC de casa):** 160 skins no estilo novo (as 19 antigas refeitas), loja com 6 temas por semana e fotos, na `feat/etapa5`, não publicadas. Detalhes em `docs/RECANTO-DO-ELO.md` §28.17.

### O que falta no jogo (levantamento de 12/12/2026)
**Para publicar a `feat/etapa5`** (nesta ordem, cada passo só com o ok do usuário):
1. ✅ **Rules** publicadas em 12/12/2026 (§8).
2. Testar num **celular de verdade**: fps na vila, toque, teclado, sair e voltar, visita entre duas contas.
   - **APK de teste `0.9.2-teste1` gerado em 12/12/2026** a partir de `725254c` (SHA-256 `861193C6…6BA8`, 20.842.821 bytes). Em 13/12/2026 subiu como pré-lançamento `v0.9.2-teste1` no GitHub, só para baixar no celular; o `android-version.json` não mudou, então ninguém recebe aviso. Mesma chave e mesmo `versionCode 46` da rc6: instala por cima dela, dá para voltar sem desinstalar, e o 47 oficial entra por cima. `versionName` mudou só na geração.
   - ⚠️ Ele usa a conta de verdade, inclusive no Sandbox de ADM (a fazenda é por pessoa). Se a mesma conta abrir depois a rc6 ou o site atual, perde só o que é novo: skins do catálogo novo, quintal e amizade com os moradores.
3. Web (`main`) e APK com `versionCode` 47 ou maior. O APK cresce cerca de 9 MB (19 MB do Recanto contra 10 MB hoje).

**Quebrado:**
- **Atualização obrigatória do APK** não obriga: `minimumVersionCode` não é lido por `src/android/android-distribution-v36-12.js`.
- ✅ **Dois aparelhos abertos ao mesmo tempo:** corrigido na web e no APK RC18 em 28/12/2026 (§13). Quem continuar na RC17 ainda grava por cima.
- ✅ **Presentes e bilhetes da visita:** corrigidos na branch em 13/12/2026. Falta conferir com duas contas de verdade. As frutas como presente esperam a publicação do Worker.
- ✅ **Esc** nos painéis: corrigido em 13/12/2026 (`docs/RECANTO-DO-ELO.md` §28.23).

**Conferido na tela em 28/12/2026, com contas fictícias:** conversa e pedido dos moradores e visita entre duas contas. **Falta:** câmera livre ao atravessar o portal.

**Desempenho (issues #4 e #13):** números atuais no §13; os daqui são de antes do corte do cenário fora da tela. triângulos por quadro com os personagens novos: fazenda 558 mil no Médio e 1,1 milhão no Alto; vila 1,24 milhão no Médio e 1,78 milhão no Alto. **Atualização de 13/12/2026, com o mapa do Blender:** fazenda de 229 a 310 mil e vila de 260 a 421 mil no Médio. Com as plantações e os animais novos, o campo cheio chega a 373 mil no Baixo e a 671 mil no Alto. Falta medir em celular de verdade.

**Tamanho:** os modelos antigos de personagem (5,6 MB) só servem de reserva e de fonte das animações; dá para tirá-los do app se o usuário aprovar.

**Rules da loja nova:** publicadas em 13/12/2026 (§8). A conta já aceita `perks`, `gear` e energia até 150.

**Plano geral, com o bloco 1 feito:** `docs/PLANO-RECANTO-VIVO.md` (Casa dos Sonhos, pesca, os dois ao vivo, jogo de ritmo, sons de ambiente e música), com a ordem sugerida. Feitos em 13/12/2026: loja, sons gravados (§28.24), skins com tecido (§28.25), casa editável (§28.26), o cavaleiro refeito no Blender (§28.27), as casas por fora (§28.28), o mapa maior (§28.30), a Akai Ville inteira no Blender (§28.31), as skins baixadas sob demanda (§28.32), as plantações (§28.33), os animais (§28.34) e os 15 bichinhos das skins (§28.35) no Blender.

**Estilo do Blender aprovado em 13/12/2026.** As skins dos 80 temas estão prontas na branch (§28.35 a §28.38). O catálogo tem 160 visuais e 112 arquivos baixados sob demanda. Os móveis e as ferramentas da mão também estão prontos (§28.39), e as janelas de cada lugar e os minigames foram refeitos (§28.40). Em 14/12/2026, onze skins foram refeitas com foto de referência (§28.42), os móveis ganharam cor e a casa ganhou prévia (§28.43), e os moradores da vila ganharam conversas e pedidos (§28.44), visual próprio feito no Blender e rotina por hora (§28.45). Faltam teste de desempenho e validação do cache no aparelho. O repositório também é editado pelo Codex (ChatGPT) no mesmo computador: conferir `git status` e `git log` antes de começar.

**Para desenhar e aprovar:** o que falta da Akai Ville viva (favores por nível de amizade, obras da vila e dias especiais; os peixes na feira já estão no ar, §28.58), em `docs/AKAI-VILLE-PROPOSTA.md`; tirar o Recanto da BETA e liberar o câmbio.

**Prontas na branch, para fechar depois de publicar:** #2, #3, #5, #6, #8, #9, #10, #11 e #12.

### Desempenho medido (10/12/2026, notebook, sem celular no cabo)
Pedido do usuário ("o app parece pesado", "piscadas na tela", "React Native seria melhor?"). Recomendação: corrigir o que foi medido no app atual (Capacitor). Em paralelo, um app Android em React Native começou em `mobile/` (commits `72af662`, `dc36b4f`, `9c4b3c7`).
- **Recanto** (o mais pesado): triângulos por quadro na fazenda: Baixo 552 mil, Médio 560 mil, Alto 1,1 milhão (sombra de ~360 peças). No notebook: Baixo ~10 ms, Alto 38 ms por quadro.
  - Troncos das árvores (`Bark_NormalTree` do `nature.glb`): ~3.200 triângulos cada, 270 mil na fazenda (metade de tudo).
  - Instanciados (árvores, flores, cogumelos) com `frustumCulled = false`: tudo é desenhado mesmo fora da tela. Na vila, a fazenda inteira (560 mil triângulos) continua sendo enviada; a vila sozinha tem 392 mil (quase tudo árvore). Vila no Baixo: 868 mil; no Alto: 1,76 milhão.
  - Correções sugeridas: simplificar as árvores no build (meshoptimizer), esconder a fazenda na vila e a vila na fazenda, corte por área nos instanciados, sombra só do que está perto no Alto.
- **Abertura:** ~2 MB lidos antes da primeira tela (JS 513 KB, Firebase 613 KB, CSS 556 KB, fontes de ícones ~280 KB); primeira pintura 1,85 s no notebook. O CSS e as fontes trazem os 1.530 ícones do Phosphor em 3 estilos (187 KB de CSS, ~430 KB de fontes); o app usa ~150 (alguns montados no código, ex.: `ph-${icon}`).
- **Piscadas:** `updateUI` refaz a aba aberta inteira (`main.innerHTML = html`, `src/ui/render.js`) a cada mudança do documento do Elo; digitando/online já são filtrados (`src/core/sync.js`). A Home desenha duas vezes ao abrir (depois do feed, `src/ui/tabs/home.js:41`; cápsulas podem dar uma terceira).
- **APK 13,8 MB:** modelos 3D 6 MB, código nativo 4,3 MB sem R8 (`minifyEnabled false`), fontes 634 KB, JS 587 KB.
- Falta medir no celular de verdade (FPS, memória, aquecimento): cabo USB + `chrome://inspect`.

## 4. Preparar um PC novo (ex.: o de casa)
1. **Git** + clonar a branch de trabalho: `git clone -b feat/etapa5 https://github.com/Teasyzi/Elo-app.git`. Se já existir um clone, entre na pasta e rode `git switch feat/etapa5` e `git pull origin feat/etapa5` para trazer o ponto mais recente.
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
- Animações extras: extraia `UAL1_Standard.glb` e `UAL2_Standard.glb` dos zips da Universal Animation Library para `../assets-work/ual` e rode `npm run recanto:anims`.
- O **itch.io é bloqueado na rede da empresa** (certificado). Por lá, pegue os pacotes do Quaternius no Poly Pizza (`poly.pizza/u/Quaternius` → Lists → pacote → Download GLTF, CC0).

## 5. Comandos
| Comando | Para quê |
|---|---|
| `npm run check` | Sintaxe. Não use `node --check`. |
| `npm run build` | Build. |
| `npm run test:unit` | Testes sem emulador (save do Recanto e escolha da fazenda). |
| `npm run test:worker` / `npm run test:rules` | Testes no emulador; precisam do emulador no ar. |
| `npm test` | Roda tudo. |
| `npm run android:release` | Gera o APK assinado e confere se ele abre até o login. Passo a passo em `docs/RELEASE.md`. |
| `npm run android:check` | Só a conferência de um APK pronto. |
| `npm run recanto:assets` | Regera os modelos 3D. |
| `npm run recanto:anims` | Regera as animações extras (UAL → esqueleto do jogo). |

- **Emulador:** `firebase emulators:start --only firestore --project demo-elo`, de dentro do repositório, com JDK 21 no PATH. Ao terminar, libere as portas 8080, 4000, 4400, 4500 e 9150.
- Neste PC, o Firebase CLI fica em `Elo-NEW/.tools/node_modules/.bin/firebase.cmd` e, desde 10/12, também global no Node da Área de Trabalho (`firebase`, 15.39). Não use `npx firebase`.
- O notebook tem o GitHub CLI (`gh`), já conectado (visto em 28/12/2026): `gh release create`. Antes, a Release do APK era criada pela API do GitHub com o login do `git` (`git credential fill`), enviando o JSON por arquivo (acentos na linha de comando quebram o JSON).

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
- **Recanto:** `src/recanto/` (index, game, farm-state, world-assets, character, character-gltf, props, appearance, quality, post, immersive, showcase) e `shared/recanto.js` (catálogo e regras). Modelos em `public/recanto/models/` (roupas, `crops`, `farm`, `nature`), gerados por `npm run recanto:assets` e `npm run recanto:world` a partir de `../assets-work`. three.js é carregado só ao abrir o jogo. No `npm run dev` existe `window.__recanto` (`debugPlace`, `debugState`, `debugSave`, `debugChar`, `debugCam`, `debugFrame`, `debugPost`) para testes automáticos; com o navegador embutido escondido o jogo quase não desenha, então use `__recanto.debugFrame(n)` para avançar quadros.
- **Dicas de teste no navegador embutido:**
  - deixe a aba em primeiro plano, porque em segundo plano o jogo cai para 1 fps;
  - feche o aviso "Elo para Android" ("Agora não") antes de clicar;
  - como o Worker V37 não está publicado, `/economy`, `/social` e `/elo` respondem "servidor desatualizado" no dev.

## 8. Publicação da V37 (quando decidir)
Ordem (detalhes em `docs/CHANGELOG-V37.md` → "Para publicar"):
1. Worker (`npx wrangler deploy`). ✅ **Publicado em 08/12/2026** pelo PC de casa, a partir de `f8603e8` (`feat/etapa5`): versão `fbab2d13-d690-4d80-9fdc-b262d1ae8eaa`. Conferido: `/push`, `/media`, `/economy`, `/social`, `/elo` e `/recanto` respondem (401 sem login, nenhuma 404). Versão anterior (V36): `96353b19-a51a-4566-9ff9-cfe5cd3c8be2`; para voltar: `cd cloudflare-worker; npx wrangler rollback 96353b19-a51a-4566-9ff9-cfe5cd3c8be2`.
   - Se mudar algo no Worker antes de publicar o app, publique de novo (`npx wrangler deploy`) e anote a versão aqui.
   - ✅ **Republicado em 09/12/2026:** versão `e740968b-73ae-42e8-8f22-6120ef5d5af9` (a partir de `3d29ff6`): não manda push de mensagem para quem está com o chat do casal aberto (`presence/{uid}.chatOpenAt` < 50 s). Para voltar à anterior: `npx wrangler rollback fbab2d13-d690-4d80-9fdc-b262d1ae8eaa`.
   - ✅ **Republicado em 10/12/2026 (notebook):** versão `1cc9546d-fbed-4ea6-bd3e-3d9ba32f9d79` (a partir de `bca31eb`): aceita presentes de visita com as culturas rápidas do Recanto (trigo, amora, arroz). Rotas conferidas (401 sem login; `/media` 405 no POST, como antes). Para voltar: `npx wrangler rollback e740968b-73ae-42e8-8f22-6120ef5d5af9`.
2. Índices e TTL (`firebase deploy --only firestore:indexes`).
   - ✅ **Índice publicado em 08/12/2026** (`messages`: `type` ↑, `timestamp` ↓, conferido com `firebase firestore:indexes`). ⚠️ **O TTL não entrou:** o Firestore só aceita TTL com cobrança ativada (plano Blaze) e o projeto está no Spark (erro 403 "billing disabled"). Sem TTL nada quebra: o app e o Worker continuam gravando `expiresAt`, só não há limpeza automática (como na V36). Se um dia ativar o Blaze, rode o mesmo comando de novo. Enquanto estiver no Spark, `firebase deploy --only firestore:indexes` vai falhar no TTL depois de criar os índices; para as Rules use `--only firestore:rules`, que não é afetado.
3. App (web + APK, atualização obrigatória do APK; antes do merge no `main`, trocar *Settings → Pages → Source* para GitHub Actions).
   - ✅ **Web publicada em 08/12/2026:** a fonte do GitHub Pages passou para **GitHub Actions** (pela API, `build_type=workflow`) e o `main` avançou de `45d0a90` (V36.12-rc6) para `1ff5135` (fast-forward da `feat/etapa5`). O workflow "Deploy GitHub Pages" (run 48210634930) fez build e deploy; https://teasyzi.github.io/Elo-app/ serve `37.0-rc1` (cache do SW `elo-v37-0-rc1-…`) e abre sem erros no console. Para voltar a web para a V36: `git push --force origin 45d0a90:main` **e** trocar o Pages de volta para "Deploy from a branch" (`main`, `/`), porque a V36 não tem build. ⚠️ A partir daqui, quem usa o site já está na V37 (a Bolsa migra para subcoleção na primeira ação); o APK antigo não enxerga os vales migrados até o APK novo sair.
   - ✅ **APK publicado em 08/12/2026, gerado no PC de casa:** Release `v0.9.2-rc1` (pré-release), `app-android-release-0.9.2-rc1.apk`, `versionCode 41`, SHA-256 `55EF1307…94DF`, 12.612.337 bytes; `android-version.json` aponta para ele (`minimumVersionCode` ainda 1). 🔑 **Chave nova:** a antiga (`349CA5A6…`, que assinou os RC1–RC4) não foi encontrada neste PC. Criamos `android/elo-release.jks` (PKCS12, alias `elo`, válida até 2054, certificado `13D2FB5E37FCE7D69604771E97281ED5A92B7C33E51012152E9D3BCC6ED06FC2`), fora do git, com backup na pasta do Google Drive "Elo - chave de assinatura (NÃO APAGAR)" (com LEIA-ME); a senha fica com o usuário, separada. Por isso **quem tem o APK antigo precisa desinstalar e instalar de novo uma vez** (o aviso do app antigo diz isso; os dados voltam com o login do Google). Se a chave antiga aparecer no notebook, não use mais: os próximos APKs saem todos com a nova. ⚠️ A SHA-1 da chave nova (`F6:FC:7B…`) só foi cadastrada no Firebase em 09/12; até então o login do Google não funcionava nos APKs rc1–rc3 (ver "Onde paramos"). Para gerar neste PC: `npm run android:sync`, depois em `android/` `gradlew.bat assembleRelease` com `JAVA_HOME` no JDK 21 e `ANDROID_HOME` em `%LOCALAPPDATA%\Android\Sdk`.
   - ✅ **Recanto em BETA para todos (09/12/2026)** e **APK 0.9.2-rc2** (Release `v0.9.2-rc2`, `versionCode 42`, SHA-256 `8A12B75D…0678`), que já vem com a BETA; o `android-version.json` aponta para ele. Na BETA: cartão "Recanto do Elo · BETA" na Home para todos; ferramentas de teste (×60, +1.000 moedas, avançar tempo, recomeçar fazenda…) e o **câmbio por Elo Coins só no Sandbox de ADM** (`recantoTestTools` em `src/recanto/game.js`; o bloqueio do câmbio é só no app, o Worker ainda aceita `recanto.exchange`). Para sair da BETA: liberar o câmbio e tirar a etiqueta.
   - ⏳ **Atualização obrigatória:** depois de testar o APK novo, `minimumVersionCode: 42` no `android-version.json`; esperar os dois aparelhos de cada casal (`userProfiles/{uid}.androidAppVersionCode`) antes das Rules.
   - ✅ **Atualização obrigatória ligada em 09/12/2026:** `minimumVersionCode: 43` (APK 0.9.2-rc3, Release `v0.9.2-rc3`), commit `f7e62c7`.
   - ✅ **Recanto E3 publicado em 10/12/2026 (notebook):** web (`main` avançou de `d1a1e38` para `8490c15`, fast-forward da `feat/etapa5`; GitHub Pages run 48557481166) e **APK 0.9.2-rc5** (versionCode 45, chave `13D2FB5E…`), Release `v0.9.2-rc5` (pré-release), `app-android-release-0.9.2-rc5.apk`, SHA-256 `B0285324…2F44`, 13.774.875 bytes, gerado no notebook; `android-version.json` aponta para ela. Atualização opcional (mínimo continua 43). Para voltar a web: `git push --force origin d1a1e38:main`.
4. Rules (staging → produção).
   - ✅ **Rules da V37 publicadas em 09/12/2026** (`firebase deploy --only firestore:rules`, a partir de `f7e62c7`), depois que o usuário confirmou que todos já estavam na versão nova. Já aceitam `presence/{uid}.chatOpenAt` (notificações). Conferido no Sandbox de ADM: Home e chat abrem, `chatOpenAt` grava, sem erro de permissão. **Publicação da V37 concluída.** Para voltar: republicar uma regra anterior pelo console do Firebase (histórico de Rules) ou `database/rules-history/`.
   - ✅ **Rules republicadas em 10/12/2026 (notebook, a partir de `bca31eb`):** campo `vila` do Recanto (Akai Ville) e a regra do chat `senderUid` (só o próprio) / `senderPersonName` (até 40 caracteres), que estava no `main` desde `5ecc161`. Testes antes: Rules 27/27 e Worker 41/41 no emulador. Para voltar: histórico de Rules no console ou `git show f7e62c7:database/firestore.rules`.
   - ✅ **Rules publicadas em 12/12/2026 (PC de casa, a partir de `026e17c`):** `garden`, campos novos de `vila` (amizade, presentes, pedidos e limite diário) e até 300 skins. Só acrescentam permissões, então a versão no ar continua salvando. Antes: as do ar eram iguais às de `bca31eb`; Worker 41/41 e Rules 29/29 no emulador. Depois: lidas de volta e iguais ao arquivo da branch. Para voltar: `git show bca31eb:database/firestore.rules` (só antes de sair o app novo).
   - ✅ **Rules publicadas em 13/12/2026 (PC de casa, a partir de `abfc5dd`):** `perks`, `gear` e energia até 150. Só acrescentam permissões. Antes: as do ar eram iguais às de `026e17c`; Rules 30/30 e Worker 41/41 no emulador. Depois: lidas de volta e iguais às de `abfc5dd`. Para voltar: `git show 026e17c:database/firestore.rules` (quem já tiver comprado melhoria para de salvar na conta).

## 9. Versões
- `ELO_WEB_VERSION = '37.0-rc1'`; `ELO_WHATSNEW_VERSION = '37.0'`.
- APK `versionCode 65`, `versionName 0.9.2-rc25` (chave `elo-release.jks`), publicado em 30/12/2026; mínimo obrigatório 46. O 56 foi só uma compilação local. O 66 (`0.9.2-rc26`) está gerado, ainda não publicado.

## 10. Preferências do usuário
- Conversa em português (Brasil).
- Liberdade para rodar npm e as ferramentas locais.
- Commit e push na branch da etapa, sem merge no `main` sem pedir.
- Corrigir o que estiver claramente quebrado, mas consultar antes e registrar cada diferença no changelog.
- Nada de compras, mensagens ou gravações no Elo real `8862`.
- Gosta de detalhes visuais caprichados (cores, ícones, partículas, animações): "esses mínimos detalhes fazem a diferença".

## 11. Plano APK, Ultra e Recanto ao vivo (14/12/2026)

**APK · Parte 1 implementada na feat/etapa5.** A rc8 (48) está publicada como pré-lançamento opcional; o manifesto mantém a mínima em 46 e o Worker com o bloqueio desativado. A rc7 ficou presa em “Preparando seu Elo” em um aparelho; a correção da checagem do manifesto está na rc8, ainda sem confirmação física. Verificar instalação sobre rc7/rc6, permissão e retorno do segundo plano. A publicação segue as aprovações da seção 7 do plano.

**Ultra · Parte 2 implementada.** Medição feita na Radeon integrada em 720p e 1080p de dia e de noite. Sintaxe, build, testes e perda/restauração de contexto no Edge passaram. Falta comparar o visual em jogo e medir uma sessão real. Próximo desenvolvimento: sala privada com presença do par.

**Ao vivo · etapa A implementada.** A sala é privada do Elo e inicia desligada. A simulação fica nas ferramentas de teste do Recanto. Worker e Miniflare passaram localmente. Próxima etapa: sincronizar a fazenda e validar as ações da visita no aparelho do dono.

**Ao vivo · etapa B implementada para trabalho, caixa de venda e comida.** A visita recebe diferenças da fazenda e o dono valida os comandos e grava. Os testes com dois clientes locais passaram. Compras, construção e decoração da visita e a conferência prolongada em dois aparelhos estão em aberto.

**Ao vivo · etapa C implementada.** Banco, mãos dadas, dança, abraço, pesca e animais sincronizados, e espaço para os dois na foto da vila. As poses do abraço foram geradas no Blender 4.5. Falta testar as cenas numa sessão longa em dois aparelhos.

**Publicação faseada (14/12/2026).** Worker 84be18de-f6fc-4f32-b9aa-609f1a2db8cc publicado com MIN_ANDROID_VERSION=0 e RECANTO_LIVE=off; main/feat/etapa5 avançou até dd41ddd. APK rc9 (49) publicado como pré-lançamento opcional; android-version.json aponta para a versão 49 com mínima 46. O LG K41s continuou preso em “Preparando seu Elo” mesmo após receber a rc8; a rc9 aplica prazo independente de 3,5 s na consulta do manifesto, build Android e npm run check passaram. Falta confirmar a abertura da rc9 no LG. No Infinix Smart 6, aparece “Não é possível instalar o app no seu dispositivo”; o APK tem minSdk 24, ABIs arm64/armeabi-v7a e a assinatura esperada. Ainda falta saber se já havia Elo instalado e de onde veio o APK. O piloto ao vivo permanece desligado.

**Trava do APK resolvida na rc10 (14/12/2026).** A causa da rc7, rc8 e rc9 era um `.catch()` na resposta de `addListener` da ponte nativa, em `src/android/update-gate.js`, e não a consulta do manifesto. Reproduzida no PC com o próprio APK rc9 e corrigida. A rc10 (50) abre até o login na conferência (`npm run android:check`) e foi publicada como pré-lançamento opcional no mesmo dia, com o manifesto em mínima 46. **Ainda falta abrir em celular.** Depois disso, a mínima pode subir para 50.

**Piloto do ao vivo ligado (14/12/2026).** Worker `fb8feaa7-97dd-40ab-999c-d84083fc671a` com `RECANTO_LIVE="7501"`: só o Elo do casal entra na sala; os outros continuam com a visita antiga. O `7501` é dado de produção e segue a mesma regra do `8862`: agentes não gravam, compram nem enviam nada nele. Para desligar, volte a variável para `off` e publique o Worker. Não use `wrangler rollback`, que pode ser recusado por causa da sala criada.

**Recanto ao vivo geral e RC15 (14/12/2026).** Web e manifesto no `main` em `a760e29`, com GitHub Pages run `49379885660`. Release `v0.9.2-rc15` (55), atualização opcional, mínima 46. Worker `63d2aba6-7fcf-425f-b585-f00e512be437`, `RECANTO_LIVE="on"` e `MIN_ANDROID_VERSION=0`. Emotes solo e em conjunto desativados no cliente e no Worker. Para limitar o ao vivo ao piloto novamente, republique com `RECANTO_LIVE="7501"`.

## 12. Auditoria do app (28/12/2026)
- ✅ **Web e Worker publicados em 28/12/2026** a partir de `dcbbbfd` (fim do `docs/CHANGELOG-V37.md`, com o caminho para voltar): criador de avatar, personagem apagado ao salvar o nome, piscadas, cache da web, Chama e a auditoria de segurança, dados e peso. **APK 0.9.2-rc17 (57) publicado no mesmo dia**, opcional, com versão mínima 46. Quem ainda usa a RC15 tem o criador quebrado e apaga o personagem ao salvar o nome.
- **Novo criador de personagem na web.** O avatar é desenhado no app, sem a API da DiceBear. A correção do Worker (`elo.switch` perdia o avatar) também está no ar.
- **38 peças nossas e o cabelo de duas cores já estão no criador.** As formas ficam em `src/profile/avatar-pieces.js`; nomes, substitutas e formato salvo, em `src/profile/avatar-options.js`. Para criar outra peça:
  - Desenhar em `avatar-pieces.js` e dar nome e substituta em `avatar-options.js`. Os testes de `tests/perfil-avatar.test.mjs` cobram as duas coisas.
  - Nunca somar peças ao estilo original: elas mudam o avatar de quem salvou poucas opções (177 de 200 no teste).
  - Nenhuma chave salva pode terminar em `Color` sem ser uma cor simples: as versões antigas mandam tudo para a API, que recusaria o desenho.
  - O Worker aceita até 30 opções por personagem; o mais completo usa 25.
- **Auditoria de segurança, dados e peso publicada na web, no Worker e no APK rc17** (detalhes no fim do changelog). Listas do Firestore usam `docsWithId` (`src/core/live-list.js`), e `data-click` só chama função do app.
- **Ficou para decidir:**
  - Na primeira visita à web, a página recarrega sozinha uns 3 s depois de o login aparecer. Basta não recarregar quando ainda não havia Service Worker (`index.html`).
  - Reduzir as duas fontes de ícones que sobram (282 KB) às letras usadas. Precisa de uma dependência de desenvolvimento nova.
  - Reforçar as Rules: reação curta, `id` igual ao do documento e conversa entre Elos só enquanto são amigos (hoje um ex-amigo ainda consegue escrever no banco, mas o app não mostra).
  - Ao encerrar um Elo, a conversa com Elos amigos continua no banco, porque também é do outro casal.
- As mudanças locais de 11/12 no salvamento da fazenda, feitas no notebook antes de juntar a `main`, estão num `git stash` local. A versão publicada na rc6 já resolve o mesmo problema de outra forma.

## 13. Auditoria do Recanto (28/12/2026)
- ✅ **Correções publicadas na web (`bed5b50`) e no Worker (`e9822196`) em 28/12/2026** (fim do `docs/CHANGELOG-V37.md`, com o caminho para voltar, e `docs/RECANTO-DO-ELO.md` §28.52). Rules não mudaram. **APK RC18 publicado no mesmo dia**, opcional: quem continuar na RC17 ainda pode gravar por cima da fazenda mais nova.
- **Medido no notebook** (Intel Iris Xe, 900×500, fazenda desenvolvida; mil triângulos por quadro e tempo mediano):

| Lugar | Baixo | Médio | Alto |
|---|---|---|---|
| Fazenda | 105–128 · 5 ms | 121–174 · 8–11 ms | 240–274 · 11–13 ms |
| Vila | 123–230 · 6–7 ms | 139–333 · 7–10 ms | 240–525 · 11–17 ms |
| Dentro de casa | 68 · 6 ms | 79 · 7 ms | 293 · 15 ms |

- **O que mais pesa agora:** os moradores da vila, com 17 mil triângulos cada, mesmo longe (102 mil dos seis na praça); os bichos (39 mil no celeiro). Dentro de casa, no Alto, provavelmente a sombra.
- **Primeira abertura:** 6,2 MB de modelos, sendo 1,9 MB de móveis, baixados mesmo por quem não entra em casa.
- **Falta medir:** celular de verdade e Ultra.
- **Melhorias:** o usuário aprovou as 4 primeiras em 28/12/2026. Publicadas no mesmo dia na web (`547c0b3`, Worker `1c57fad0`) e no APK RC19: moradores mais leves de longe, móveis só ao entrar em casa, e chegada na vila com o contador de quadros escondido (fim do changelog, §28.53 do `docs/RECANTO-DO-ELO.md`). **A 1, escolher o que vender na caixa, também foi publicada (§28.54).** **Usar os móveis foi publicado em 29/12/2026 na web** (`068dc0b`, Worker `efc38417`) **e no APK RC20**: sentar em 9 móveis, deitar em 4 camas e dormir para recuperar energia. Regras e testes na §28.55 do `docs/RECANTO-DO-ELO.md` e no fim do changelog; desenho em `../desenhos/usar-moveis.html`. Quem continuar na RC19 vê o par sentado na cama. **Gestos do casal: publicados em 29/12/2026 na web e no APK RC21** (`e3b7c49`, Worker `3c5b5d68`; abraço, beijo, dança e mãos dadas; §28.56 do `docs/RECANTO-DO-ELO.md` e fim do changelog; desenho em `../desenhos/gestos-do-casal.html`). Quem continuar na RC20 não tem os gestos. Os gestos de uma pessoa só seguem desligados por `LIVE_EMOTES_ENABLED`. **Pesca de verdade: publicada em 29/12/2026 na web e no APK RC22** (`e66ee39`, Worker `f2c7e069`; §28.57 do `docs/RECANTO-DO-ELO.md` e fim do changelog; desenho em `../desenhos/pesca-de-verdade.html`). Quem continuar na RC21 não tem a pesca nova. **Vender peixes: publicado em 29/12/2026 na web** (`d01d9f0`, Worker `14c41d8c`; feira com aba de peixes, pedido da Nami, presentes para os moradores, papel de peixe no mural e dar o peixe para o par; §28.58 do `docs/RECANTO-DO-ELO.md` e fim do changelog; desenho em `../desenhos/vender-peixes.html`). Está também no APK RC23, publicado em 30/12/2026. Quem continuar na RC22 não tem. As demais ainda não foram aprovadas: amizade com os moradores e obras da vila.

## 14. Revisão do começo do jogo (30/12/2026): publicada em 30/12/2026, na web e no APK RC24
Pedido do usuário: o começo não prende, é difícil entender como ganhar dinheiro, a casa deveria vir com cama, guarda-roupa, geladeira e fogão, e os dois deveriam poder ir juntos a Akai Ville. Desenho em `../desenhos/comeco-do-jogo.html` (fonte em `../desenhos/fontes/comeco-do-jogo/`, `node monta.mjs`). **Aprovada e programada em 30/12/2026**, com um aviso no jogo sobre os móveis em "Guardados". Regras na §28.59 do `docs/RECANTO-DO-ELO.md`, resumo no fim do changelog. **Publicada em 30/12/2026 na web** (`fbab8c6`, Worker `bb621684`). Está também no APK RC24, publicado no mesmo dia. Quem continuar na RC23 não tem. O que segue é o diagnóstico de antes.

- **O que foi medido** (conta nova no emulador, 844×390): 11 telas de tutorial (~430 palavras), sem falar de pesca nem de Akai Ville; a seta do primeiro objetivo fica fora da tela (`placeTourPin` não prende na borda); a cerca da plantação só abre do lado oposto à casa; depois de regar, os "Primeiros passos" acabam com 5 minutos de espera pela frente.
- **Dinheiro:** 9 trigos dão 18 de lucro; um peixe vale ~30 (barra de energia cheia ≈ 740). O guarda-roupa custa 1.500 e a casa nasce vazia (`plots.p1.it: []`), embora a escolha de personagem e o tutorial falem dele.
- **Móveis:** os quatro já existem (`bed_double`, `wardrobe`, `fridge`, `oven`, 4.500 no total) e cabem na casinha em (5,0), (9,0), (0,0) e (2,0), giro 0. Geladeira e fogão ainda não fazem nada.
- **Akai Ville a dois:** na visita, a placa não faz nada (`rawAction` exige `!visiting`; `goVila` também recusa). Dá para se encontrar indo cada um pela própria fazenda ou pelo botão do coração, mas os dois chegam no mesmo ponto e voltam cada um para a sua fazenda. Corações e missões já são por pessoa; moradores e preços já são iguais para todos.
- **Proposta:** (A) casa com os quatro móveis e a primeira roupa de presente; quem já joga recebe o que falta em "Guardados"; (B) objetivos guiados no lugar do tutorial, com a pesca durante a espera do trigo e sempre um próximo objetivo; (C) tocar nas moedas abre "Como ganhar moedas", com "Me leve"; (D) ir à vila durante a visita, com convite, chegada lado a lado e volta para a mesma fazenda.
- **Não mexer nos preços das sementes:** o usuário quis que as rápidas rendam menos.

## 15. Cozinhar no fogão e jantar a dois (30/12/2026): publicado na web e no APK RC25
Desenho em `../desenhos/cozinhar-no-fogao.html` (fonte em `../desenhos/fontes/cozinhar-no-fogao/`), aprovado e programado em 30/12/2026. Regras na §28.60 do `docs/RECANTO-DO-ELO.md`, resumo no fim do changelog.

- **Publicado em 30/12/2026:** Rules (limite do inventário de 64 para 128), Worker `72c3497b-d02f-45ff-a6c6-f6207fb729a1` (mensagem `meal`) e web (`main` em `c053228`).
- **APK RC25 (65)** publicado no mesmo dia, depois que o usuário abriu no celular (`main` em `6709e8d`). Falta saber como foram o fogão e o jantar a dois com contas reais.
- **Por que essa ordem:** com as Rules antigas, uma fazenda com muitos itens diferentes e os pratos novos pode parar de salvar. O Worker antigo descarta o convite para comer junto.
- **Para voltar atrás:** a web volta para `bb021a8` e depois o Worker para `bb621684-b4f6-44e3-a7d1-fa3d25915b81`. As Rules novas ficam: só aceitam mais itens. Quem já cozinhou não perde os pratos: a versão antiga guarda sem mostrar.

## 16. O segredo do Recanto, começo e capítulo 1 (30/12/2026): publicado na web, falta o APK
Pedido do usuário: "parece que falta algo", o jogo "não chama o público". Desenho em `../desenhos/segredo-do-recanto.html` (fonte em `../desenhos/fontes/segredo-do-recanto/`), aprovado e programado em 30/12/2026. Regras na §28.61 do `docs/RECANTO-DO-ELO.md`, resumo no fim do changelog.

- **Publicados em 30/12/2026:** Rules e Worker `336a14d2-db5f-4fc2-aed6-a8a4b2852fb7`, os dois com o código de `6e62975`, e a web (`main` em `34bb9d4`). O APK RC26 (66) está gerado e conferido no notebook: falta o usuário abrir no celular e dar o ok para publicar.
- **Por que essa ordem:** quem grava o avanço do casal é o Worker (ação `recanto.segredo`), e as Rules novas deixam o casal ler `relationships/{casal}/recanto/segredo`. Sem um dos dois, a árvore não responde.
- **Para voltar atrás:** a web volta antes (`6709e8d`) e depois o Worker (`72c3497b-d02f-45ff-a6c6-f6207fb729a1`). As Rules novas ficam: só liberam uma leitura. O avanço do casal continua guardado. A luminária de estrela some do save de quem gravar pela versão antiga.
- **Falta conferir:** celular de verdade, contas reais e a chegada dos avisos.
- **Capítulos 2 a 5:** só no desenho. O capítulo 2 começa em Akai Ville, com o martelo marcado na tesoura.
