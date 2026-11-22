# Elo — O espaço de vocês

App para casais (PWA + APK Android via Capacitor) com chat, missões, Elo Coins, loja de temas, pet, jogos, cápsula do tempo e notificações push.

- **Web/PWA:** publicado via GitHub Pages em `https://teasyzi.github.io/Elo-app/`
- **Android:** Capacitor 8 (`android/`), APKs distribuídos em **GitHub Releases** e anunciados em `android-version.json`
- **Backend:** Firebase (Auth + Firestore + FCM) — projeto `elo-app-82e6e`
- **Push e mídia:** Cloudflare Worker (`cloudflare-worker/`) + R2

## Estrutura

| Caminho | O que é |
|---|---|
| `index.html` | Página única do app |
| `app.js` | Núcleo do app (Firebase, telas, chat, loja…) |
| `v36-11.js` | Painel/sandbox de administrador, temas e jogos expandidos |
| `app-fluidity.js` | Ponto de entrada que importa os hotfixes ativos (`app-fluidity-*.js`) |
| `android-*.js` | Integração Android (guarda RC2 e atualizador do APK) |
| `styles.css`, `tailwind.css` | Estilos (o `tailwind.css` é gerado por `npm run build:css`) |
| `sw.js` | Service Worker (cache offline + push em segundo plano) |
| `android/` | Projeto nativo Android (plugins Java próprios em `br/com/eloapp`) |
| `cloudflare-worker/` | Worker de push e upload de mídia |
| `functions/` | Cloud Function antiga de push (não é a usada hoje — ver docs/AUDITORIA-E-PLANO.md) |
| `scripts/prepare-capacitor.mjs` | Copia os arquivos web para `www/` antes do build Android |
| `docs/` | Changelogs, guias Android/notificações e o plano de auditoria |

## Comandos

```bash
npm install
npm run build:css          # gera tailwind.css
npm run android:sync       # build:css + copia para www/ + cap sync
npm run android:open       # abre no Android Studio
```

No Windows, `gerar-apk.cmd` automatiza a geração do APK.

> `www/` é gerado automaticamente e **não é versionado**.

## Publicar uma nova versão

Veja `docs/COMO-ATUALIZAR.txt` e a seção "Fluxo Git" em `docs/AUDITORIA-E-PLANO.md`.

## Histórico

Changelogs de cada versão em `docs/changelog/`.
