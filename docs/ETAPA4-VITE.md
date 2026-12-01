# Etapa 4 · Vite e módulos

Branch: `feat/etapa4-vite` (a partir de `feat/etapa3-rules`). Refatoração sem mudança de comportamento.

## Fase 1 · Build com Vite (feita)

### Estrutura

| Antes (raiz) | Agora |
|---|---|
| `app.js`, `v36-11.js` | `src/app.js`, `src/v36-11.js` |
| `app-fluidity*.js` (agregador + 11 hotfixes) | `src/fluidity/` |
| `android-rc2-guard.js`, `android-distribution-v36-12.js` | `src/android/` |
| `elo-content-v37.js` | `src/content/elo-content-v37.js` |
| `elo-economy-v37.js` | `shared/elo-economy-v37.js` (o Worker importa `../../shared/elo-economy-v37.js`) |
| `tailwind-input.css` → `tailwind.css` gerado | `src/styles/tailwind.css` (processado pelo `@tailwindcss/vite`) |
| `styles.css` | `src/styles/styles.css` |
| `sw.js` com lista fixa | `src/sw.js` (template; o build gera `sw.js` com os arquivos com hash) |
| `manifest.json`, `404.html`, `icons/` | `public/` |
| `android-version.json` | **continua na raiz** (os APKs instalados leem `raw.githubusercontent.com/Teasyzi/Elo-app/main/android-version.json`); o build copia para `dist/` e `www/` |

`index.html` carrega só `src/main.js`, que importa, nesta ordem: Tailwind → `styles.css` → ícones Phosphor → `app.js` → `v36-11.js` → `fluidity/app-fluidity.js`. É a mesma ordem dos três `<script type="module">` antigos.

### O que mudou por baixo

- **Firebase SDK 10.8.0 via npm** (mesma versão do CDN). Todos os imports, inclusive os `import()` dinâmicos dos hotfixes e da distribuição Android, usam `firebase/*`, então há uma única instância do SDK. O `package.json` tem um `overrides` porque o `@capacitor-firebase/authentication` pede o Firebase 12 como peer opcional (o app usa o plugin só pelo `window.Capacitor.Plugins`).
- O Firebase vai num chunk próprio (`assets/firebase-*.js`), que muda pouco entre deploys.
- **Ícones Phosphor 2.1.2 locais** (pesos regular, bold e fill; o app só usa `ph-bold` e `ph-fill`). O plugin `eloPhosphorWoff2` deixa só as fontes `.woff2` no bundle.
- O Service Worker (`sw.js`) **continua** usando `importScripts` do Firebase compat no gstatic. É um contexto separado e não precisa do bundle.
- O cache do SW agora se chama `elo-v<versão>-<hash>`. Cada deploy com arquivos novos gera um `sw.js` diferente, e o banner de atualização aparece.
- No `npm run dev`, `/sw.js` é um SW que se desregistra (o SW real faria cache dos módulos do Vite).
- O CSS gerado tem exatamente as mesmas classes do `tailwind.css` antigo (comparado na migração).

### Comandos

- `npm run dev`: servidor de desenvolvimento (porta 5173).
- `npm run build`: gera `dist/` (GitHub Pages).
- `npm run preview`: serve o `dist/` (porta 4173).
- `npm run prepare:android:web`: gera `www/` com `vite build --mode android`. A versão do APK vem do `android/app/build.gradle`: o build injeta `window.__ELO_BUILD_INFO__` no `index.html` e o `ANDROID_RELEASE` na distribuição Android. O `gerar-apk.ps1` não mudou.
- `npm test`: sintaxe (`check`) → build → Worker (23) → Rules (17).

### Publicação

`.github/workflows/pages.yml` publica o `dist/` a cada push no `main`. **Antes do merge**, troque a fonte do Pages para "GitHub Actions" (ver `docs/ETAPA3-PUBLICACAO.md`).

## Fase 2 · Hotfixes absorvidos (feita)

Os 11 hotfixes e o `v36-11.js` saíram do runtime (arquivados em `archive/retired-features/fluidity-hotfixes-v36/`, com uma tabela de onde cada coisa foi parar).

`src/main.js` carrega `app.js` e depois `runtime.js`, na mesma posição em que antes carregavam `v36-11.js` e o agregador:

| Módulo | Conteúdo |
|---|---|
| `src/core/firebase.js` | instância única de app, Auth e Firestore |
| `src/core/auth-recovery.js` | login Google no APK (etapas + timeouts) e recuperação do vínculo |
| `src/themes/appearance-sync.js` | tema e compras em `userProfiles/{uid}.appearance` entre aparelhos |
| `src/admin/admin.js` | painel ADM e Sandbox (o `app.js` consulta `isAdminSandboxActive()`) |
| `src/ui/fluidity.js` | estado "ocupado", ajustes de imagem, barra de atalhos do perfil |
| `src/chat/incremental-render.js` | troca só as linhas do chat que mudaram |
| `src/android/index.js` | carrega a distribuição Android depois do login |
| `src/styles/runtime.css` | todo o CSS que os hotfixes injetavam, na mesma ordem |

No antigo `app.js` (hoje `src/themes/themes.js` e vizinhos, ver Fase 3): catálogo único de temas (base + 6 grátis), `ownedThemes()` único, Studio V2 como único seletor (`openThemeStudio` = `openThemeStudioV2`), Celestial suspenso por `ELO_DISABLED_THEMES`, `showToast` desligado por flag, e `switchTab`/`openProfileModal`/`updateCharacterPreview`/missões/jogo com o comportamento dos patches embutido.

As diferenças de comportamento (correções que os hotfixes pretendiam e não conseguiam) estão no `docs/CHANGELOG-V37.md`.

`window.currentUser`, `window.coupleId` e `window.coupleData` são estado global: o código atribui a eles sem `let`, e os módulos leem de `window`.

## Fase 3 · `app.js` dividido por domínio (feita)

O antigo `src/app.js` (7 mil linhas num só escopo) virou 54 módulos de domínio, e o `src/app.js` agora só faz a inicialização.

### Como ficou

- **Módulos de domínio** têm apenas declarações (funções, constantes) e o registro das funções em `window.*` que o HTML chama por `onclick=`. Importam uns dos outros só o que usam.
- **`src/app.js` (boot)** importa todos os domínios e executa, **na ordem original**, os passos com efeito colateral: listeners globais (`visibilitychange`, `pageshow`, `resize`, `popstate`, `keydown`), o primeiro render e o `onAuthStateChanged`. Assim a ordem de inicialização não depende da ordem de avaliação dos imports circulares.
- **Estado compartilhado:** os `let` usados por mais de um módulo (73, ex.: `activeTab`, `chatMessages`, `chatDraft`) viraram propriedades de `S`, exportado por `src/core/state.js` (`S.chatDraft = ...`). Os `let` usados por um só módulo continuam locais. `currentUser`, `coupleId` e `coupleData` continuam em `window`.
- **Regra para novos módulos:** nada de chamar função de outro módulo no topo do arquivo (durante o carregamento). Inicialização vai para o boot (`src/app.js`).

### Como a divisão foi feita

Por AST (acorn + eslint-scope), sem reescrever código à mão:
- cada instrução de topo foi para o módulo do seu domínio com o texto e os comentários originais (todos os 256 comentários preservados);
- imports e exports saíram das referências reais, considerando o escopo;
- o divisor recusava qualquer uso, durante o carregamento, de algo de outro módulo com dependência circular (não houve nenhum).

### Verificação

- Nenhum identificador ficou sem declaração ou import (só globais do navegador).
- As mesmas funções em `window.*` antes e depois.
- O CSS gerado é idêntico, e o bundle JS é idêntico entre a versão com e sem comentários.
- No navegador, logado, as 7 abas, 13 modais, a Loja, o chat e os fluxos de tema deram o mesmo resultado da Fase 2, sem erros.
- `npm test` (sintaxe, build, Worker 23, Rules 17) e o build Android passam.

### Mapa dos módulos

| Pasta | Módulo | Conteúdo | Linhas |
|---|---|---|---|
| `core/` | `platform.js` | Plataforma em execução (web, PWA ou APK Capacitor). | 7 |
| `core/` | `version.js` | Versão do app web e notas da versão (modal de novidades). | 15 |
| `core/` | `state.js` | Estado global do app: valores iniciais em window.* e o objeto S com o estado compartilhado. | 106 |
| `core/` | `utils.js` | Utilitários gerais (serialização estável, comparação de versões Android). | 17 |
| `core/` | `auth.js` | Login Google, sessão e saída da conta. | 159 |
| `core/` | `people.js` | Nomes e perfis dos membros do casal. | 9 |
| `core/` | `worker-client.js` | Cliente do Cloudflare Worker (economia, social e ciclo de vida do Elo). | 34 |
| `core/` | `progress.js` | Moedas, XP e níveis. | 35 |
| `core/` | `sync.js` | Sincronização do documento do relacionamento (onSnapshot). | 170 |
| `notifications/` | `config.js` | Configuração de push: FCM web, endpoint do Worker, canais nativos e preferências padrão. | 53 |
| `notifications/` | `center.js` | Notificações do casal: push para o parceiro, central e preferências. | 116 |
| `notifications/` | `native-push.js` | Push nativo (Capacitor): tokens, canais, ações e resposta rápida. | 257 |
| `notifications/` | `onboarding.js` | Permissões, novidades da versão e primeira entrada. | 247 |
| `store/` | `catalog.js` | Categorias da Loja e guia de uso de cada item. | 46 |
| `store/` | `store.js` | Compras na Loja, presentes virtuais e uso de itens da Bolsa. | 106 |
| `store/` | `vouchers.js` | Conclusão e revisão de vales. | 23 |
| `store/` | `store-ui.js` | Interface da Loja: filtros, busca, ordenação e detalhes. | 98 |
| `ui/` | `toast.js` | Avisos flutuantes (desligados desde a V36.11.14). | 19 |
| `ui/` | `dialogs.js` | Confirmação genérica e explicação da sinergia. | 13 |
| `ui/` | `navigation.js` | Navegação entre abas. | 42 |
| `ui/` | `html.js` | Escape de HTML. | 5 |
| `ui/` | `modal.js` | Modal genérico. | 6 |
| `ui/` | `render.js` | Renderização das abas (updateUI). | 462 |
| `quests/` | `daily-quests.js` | Missões diárias: sorteio determinístico por casal e cronômetro até o próximo dia. | 101 |
| `quests/` | `quests.js` | Missões: pedir, confirmar, cancelar, aprovar e recusar. | 307 |
| `streak/` | `countdown.js` | Contagem regressiva da Chama na Home. | 32 |
| `streak/` | `streak.js` | Chama do casal: dados, recompensas e check-in diário. | 85 |
| `profile/` | `avatar.js` | Avatar (DiceBear/SVG): editor, prévia, cores, aleatório e foto de perfil. | 780 |
| `profile/` | `profile.js` | Modal de perfil: dados, foto do Google e nível. | 100 |
| `elo/` | `invite.js` | Código e link de convite do Elo. | 52 |
| `elo/` | `membership.js` | Criação, entrada e restauração do vínculo do casal. | 143 |
| `elo/` | `couple.js` | Dados do casal: estatísticas, marcos, sair/trocar de Elo, compartilhar e datas. | 318 |
| `themes/` | `themes.js` | Temas do Elo: catálogo, posse, aplicação, prévia, compra, tema próprio e Studio V2. | 327 |
| `themes/` | `chat-appearance.js` | Visual da conversa: cores das mensagens e papel de parede do chat. | 61 |
| `chat/` | `gifts.js` | Presentes e surpresas enviados no chat. | 36 |
| `chat/` | `messages.js` | Mensagens do chat: normalização, textos, arquivos e seleção múltipla. | 147 |
| `chat/` | `sync.js` | Sincronização do chat: migração legada, histórico, badge e leitura. | 189 |
| `chat/` | `presence.js` | Presença do parceiro: online, digitando e leitura. | 99 |
| `chat/` | `actions.js` | Ações de mensagem: responder, editar, apagar, reagir e enviar. | 104 |
| `chat/` | `media.js` | Mídia do chat: compressão, upload para o R2, cache e hidratação. | 283 |
| `chat/` | `audio.js` | Áudio do chat: player e gravação (web e nativa). | 239 |
| `chat/` | `attachments.js` | Anexos: lote de fotos, arquivos e mensagens especiais. | 198 |
| `chat/` | `composer.js` | Campo de mensagem, datas e encaminhamento. | 91 |
| `chat/` | `interactions.js` | Reações, gestos nas mensagens e rolagem do chat. | 221 |
| `chat/` | `media-viewer.js` | Visualizador de fotos do chat. | 48 |
| `chat/` | `render.js` | Renderização da aba Chat e ajuste ao teclado (visualViewport). | 289 |
| `chat/` | `search.js` | Busca no chat e arquivo completo de mensagens. | 71 |
| `chat/` | `partner-profile.js` | Perfil do parceiro no chat, botão voltar e mensagens fixadas. | 101 |
| `social/` | `social.js` | Amigos entre Elos: código social, pedidos e chat social. | 460 |
| `home/` | `extras.js` | Humor, cápsulas do tempo e retrospectiva semanal. | 50 |
| `home/` | `achievements.js` | Conquistas e atividade. | 33 |
| `games/` | `daily-question.js` | Pergunta do dia. | 19 |
| `games/` | `quick-game.js` | Jogo rápido do casal. | 188 |
| `moments/` | `moments.js` | Momentos (fotos do casal): sincronização, paginação e envio. | 180 |

