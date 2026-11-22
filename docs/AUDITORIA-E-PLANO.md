# Auditoria do Elo-app — Novembro/2026

Estado auditado: commit `45d0a90` (V36.12 RC6 · Android 0.9.1-rc6 / versionCode 40).

---

## 1. Limpeza já feita nesta branch

| Ação | Motivo |
|---|---|
| Removidos `script2.js`, `script3.js`, `script4.js` | Cópias antigas do app (V16–V20) — nenhum arquivo os carrega |
| Removido `app-android-release-rc1.js` | Substituído por `android-distribution-v36-12.js` |
| Removidos hotfixes `v36-11-15`, `-21`, `-23`, `-24`, `-25`, `-26` e `v36-12-auth` | Não são importados por `app-fluidity.js`, nem pelo `sw.js`, nem pelo build Android |
| Removido `cloudflare-worker/wrangler.backup.jsonc` | Idêntico ao `wrangler.jsonc` (só mudava espaço em branco) |
| 50+ arquivos `V36.*-ALTERACOES.txt` → `docs/changelog/` | Poluíam a raiz do repositório (e eram publicados no GitHub Pages) |
| Guias Android/Notificações → `docs/android/` e `docs/notificacoes/` | Organização |
| `www/` removido do Git e adicionado ao `.gitignore` | É gerado por `prepare-capacitor.mjs`; a cópia versionada estava **desatualizada** (sem `v36-11.js` nem os hotfixes) |
| `.gitignore` agora bloqueia `*.apk`, `*.aab`, `.env*`, `*.log` | Evitar subir builds/segredos |
| `README.md` reescrito | O anterior descrevia a V17–V22 e dizia que não existia `functions/` |

Nenhum código executado pelo app foi alterado nesta limpeza.

---

## 2. Problemas encontrados

### 🔴 Críticos

1. **Arquitetura de "hotfix em cima de hotfix".** `app-fluidity.js` carrega 11 módulos que sobrescrevem funções globais do `app.js` (`window.selectEloTheme` é embrulhada 3×, `window.reactCelestialBlackHole` 6×, `window.coupleId` 4×). Isso causa ordem de execução frágil, bugs que "voltam" e dificuldade enorme de depurar o login. São ~300 linhas de lógica de sessão/login espalhadas em `session-restore` + `login-stability` com `setInterval` de polling.
2. **Regras do Firestore não estão no repositório.** Só existe um trecho de exemplo (`docs/notificacoes/firestore-notifications.rules.txt`), e ele permite que **qualquer usuário logado crie notificações em qualquer Elo** (não verifica se é membro do casal). Como moedas, compras de temas, missões e pet são gravados pelo próprio cliente (`increment(...)`), a segurança da economia depende 100% das regras — que hoje não dá para revisar nem versionar.
3. **XSS no `showToast`.** *(revisado na Fase 1)* A maior parte do `app.js` já usa `escapeHTML` direitinho. O ponto vulnerável era o `showToast`, que inseria a mensagem com `innerHTML`. Várias mensagens incluem `partner.name`, `item.title` e `file.name`. ✅ Corrigido: agora usa `textContent`.
4. ✅ *(corrigido)* **Service Worker quebra se o CDN falhar.** `sw.js` chama `importScripts('https://www.gstatic.com/...')` no topo. Se esse download falhar (rede ruim, bloqueio), **o SW inteiro não registra** — perde cache offline e push. Confirmado no teste headless: `ServiceWorker script evaluation failed`.

### 🟠 Erros/avisos de console

Teste feito em Chromium headless (CDNs externos bloqueados neste ambiente, então o fluxo logado não foi testado):

- `Elo PWA: falha ao registrar Service Worker … script evaluation failed` → item 4 acima.
- `[Elo] Observador de recuperação: TypeError: Failed to fetch dynamically imported module` → o hotfix de restauração de sessão tenta importar o Firebase de novo e não trata a falha.
- 9 linhas `console.info` de versão a cada abertura (uma por hotfix) + **86 `console.*` no `app.js`**, **16 no `v36-11.js`**. Precisa de um logger único que só fale em modo debug.
- `@phosphor-icons/web` é carregado do unpkg **sem versão fixa** — uma atualização da biblioteca pode quebrar ícones sem nenhum commit seu.

### 🟡 Código morto / resquícios

- **Toasts desligados:** `app-fluidity-core-v36-11-14.js` faz `window.showToast=()=>false`, então **nenhum aviso aparece**, nem os de erro (falha no login, arquivo grande demais, compra sem moedas). Decidir se volta.

- ✅ **Tema Celestial** *(refeito na V36.12.1)*: as 6 implementações antigas de gravidade e o loop de cometas foram removidos de `core-v36-11-14`, `16`, `19`, `20`, `22` e `v36-11.js`. O CSS perdeu 76 regras e 18 animações (~14 KB). O hotfix `v36-11-27`, que bloqueava o tema, foi apagado. O tema voltou com `celestial-blackhole.js` (veja abaixo).
- **`functions/` + `firebase.json`**: Cloud Function de push que não é a usada (o app usa o Cloudflare Worker em `ELO_PUSH_ENDPOINT`). Manter os dois é confuso e pode gerar **notificação duplicada** se alguém fizer deploy da Function.
- `android-rc2-guard.js` (4 linhas) — guarda de uma RC antiga; provavelmente pode ir para dentro do módulo de distribuição.
- `sw.js` faz cache de `./app-fluidity.js?v=36.12-rc6`, URL que ninguém pede.
- `?v=36.11.8` no `index.html`/`sw.js` enquanto o app está na V36.12 — o versionamento de cache é manual e já está dessincronizado (12 commits só de "bump cache").
- `gerar-apk.ps1` tem caminhos fixos de um PC (`C:\Users\aqueiroz\Desktop\...`).
- Arquivos de teste de exemplo do Capacitor (`ExampleUnitTest.java`, `ExampleInstrumentedTest.java`) com pacote `com.getcapacitor.myapp`.

### 🟡 Outros

- `android-version.json` anuncia **0.9.1-rc4 (code 38)**, mas o código já está em **rc6 (code 40)**. RC5/RC6 nunca foram anunciadas aos usuários.
- Firebase JS SDK **10.8.0** (bem desatualizado) carregado por CDN — sem bundler, sem tree-shaking, sem funcionar offline na primeira carga.
- `app.js` com **7.760 linhas / 595 KB**, 221 atribuições em `window.*` e 227 `onclick=""` inline — impede CSP e dificulta manutenção.
- Worker com `ALLOWED_ORIGIN: "*"` (a autenticação por token existe, mas o ideal é restringir à origem do app).
- Nenhum teste, lint ou CI.

---

## 3. Como passar a salvar no GitHub (fluxo Git)

Hoje: todo commit vai direto para `main`, vários commits por correção ("bump cache", "empacotar", "carregar"), versões só no texto do commit e changelogs como arquivos soltos na raiz.

**Proposta:**

1. **`main` = o que está publicado.** Trabalho novo em branches `feat/…`, `fix/…`, `chore/…` e entra via Pull Request (mesmo trabalhando sozinho — dá histórico e revisão).
2. **Um commit por mudança lógica**, com prefixo: `fix: login Google não restaura o Elo`, `feat: …`, `chore: …`. Nada de commit separado só para "bump cache".
3. **Versão em um lugar só** (`package.json` → `version`). Um script lê essa versão e atualiza `sw.js`, os `?v=` do `index.html` e o `build.gradle` automaticamente.
4. **Tags e Releases:** cada versão publicada vira uma tag `v0.9.1-rc6` com o APK anexado ao GitHub Release. Changelog num único `CHANGELOG.md` (o histórico antigo fica em `docs/changelog/`).
5. **GitHub Actions:**
   - em PR: lint + checagem de sintaxe + verificar que todo import local existe;
   - em tag: buildar o APK assinado (keystore em *Secrets*), anexar ao Release e atualizar `android-version.json`;
   - em `main`: publicar o GitHub Pages a partir de uma pasta `dist/` (assim `android/`, `functions/`, `docs/` deixam de ficar públicos no site).
6. **Versionar `firestore.rules` e `firestore.indexes.json`** e fazer deploy pelo `firebase deploy --only firestore`.

---

## 4. Plano de correção (em ordem)

### Fase 1 — Segurança e estabilidade (urgente)
- [ ] Baixar as regras atuais do Firestore para `firestore.rules`, revisar (membro do casal em todas as subcoleções, moedas só aumentam por valores válidos, notificações só para o parceiro) e versionar.
- [x] `showToast` com `textContent` (o resto do `app.js` já escapa os textos do Firestore).
- [x] `sw.js` resiliente: `importScripts` em `try/catch` e instalação do cache tolerante a arquivo ausente.
- [x] A página não recarrega mais na primeira instalação do SW, só em atualizações.
- [x] Console silencioso em produção (`localStorage.elo_debug = '1'` reativa `log/info/debug`; `warn/error` continuam).
- [x] Versões de cache alinhadas em `36.12.1` (`index.html` e `sw.js`); removida a entrada de cache que ninguém pedia.
- [x] Regra de exemplo das notificações agora exige que remetente e destinatário sejam membros do Elo.
- [x] Phosphor Icons fixado em `@2.1.1`.
- [ ] Publicar `android-version.json` correto para a RC6 (precisa do APK assinado: SHA-256 e tamanho).
- [x] Toasts de erro reativados (sucesso e info continuam silenciosos).
- [x] `functions/` removida; o push fica só no Cloudflare Worker.

### Fase 2 — Consolidar os hotfixes
- [ ] Incorporar cada hotfix ativo direto na função original do `app.js` (começando por login/sessão: `session-restore` + `login-stability` viram **um** fluxo baseado em `onAuthStateChanged`, sem polling).
- [ ] Unificar o sistema de temas (hoje espalhado em 6 arquivos) num único módulo.
- [x] Tema Celestial refeito (`celestial-blackhole.js`):
  - um único canvas WebGL pequeno (só em volta do buraco negro) no lugar de ~50 elementos DOM com blur;
  - lente gravitacional nas estrelas, disco de acreção com rotação kepleriana e beaming Doppler, arco lenteado sobre a sombra e anel de fótons;
  - ao tocar, o disco aquece, a matéria espirala para dentro e uma onda gravitacional se espalha;
  - 3 níveis de qualidade (resolução/FPS) pelo aparelho, redução automática se engasgar, pausa fora da aba Início, com o app em segundo plano ou com modal aberto, e fallback Canvas 2D sem WebGL.
- [ ] Logger único (`eloLog`) que só imprime com `localStorage.elo_debug = 1`.

### Fase 3 — Organização do código e build
- [ ] Adotar **Vite**: Firebase via npm (versão atual), módulos de verdade (`src/chat.js`, `src/store.js`, `src/themes.js`…), hash automático nos arquivos (acaba o "bump cache" manual), `dist/` para Pages e Capacitor.
- [ ] Trocar `onclick=""` inline por `addEventListener`/delegação → permite ativar Content-Security-Policy.
- [ ] ESLint + Prettier + GitHub Actions (seção 3).
- [ ] Testes mínimos: regras do Firestore no emulador e fluxo de login/vínculo com Playwright.

---

## 5. Ideias de melhoria (as principais)

1. **Economia e ações sensíveis no servidor** — moedas, compras, recompensas de missões e pet validados no Worker (que já existe), não no cliente. Evita trapaça e inconsistência entre os dois celulares.
2. **Modo offline de verdade** — ativar a persistência do Firestore (`persistentLocalCache`) para abrir o chat e o histórico sem internet e enviar quando voltar.
3. **Onboarding e vínculo mais simples** — convite por link/QR Code, tela de "aguardando parceiro" clara e recuperação de conta (o login/vínculo é onde está a maior parte dos bugs recentes).
4. **Chat completo** — paginação de mensagens antigas, mensagens de voz com prévia de onda, indicador de "visto" confiável e busca no histórico.
5. **Notificações inteligentes** — respeitar "não perturbe"/horário, agrupar várias mensagens em uma notificação e resposta rápida direto da notificação no Android (o plugin já existe).
6. **Calendário do casal** — datas importantes, lembretes de aniversário de namoro e planos ("encontros") integrados às missões.
7. **Backup e exportação** — exportar fotos/mensagens/momentos (zip ou PDF da retrospectiva) e encerrar o Elo com cópia dos dados.
8. **Desempenho** — dividir o `app.js` por tela com carregamento sob demanda, compressão de imagens antes do upload e animações dos temas desligadas em aparelhos fracos / "reduzir movimento".
9. **Acessibilidade e idioma** — rótulos nos botões só com ícone, contraste revisado nos temas e preparar textos para tradução (i18n).
10. **Monitoramento de erros** — capturar erros de produção (ex.: Sentry ou um endpoint no Worker) para saber o que quebra no celular dos usuários sem depender de print.
