# Auditoria do repositório — V1

Data: 2026-10-07
Base: Fase 27

## Resultado

A Fase 28 é uma limpeza estrutural e de documentação. Não altera o Firebase e não publica Rules.

## O que foi organizado

- 26 documentos históricos de fases/auditorias foram movidos para `docs/history/milestones/`.
- A antiga instrução de release V35.1 foi movida para `docs/legacy/release/`.
- O README histórico foi preservado em `docs/legacy/readme/README-V17-HISTORY.md`; o `README.md` atual agora descreve o estado real do projeto.
- `cloudflare-worker/wrangler.backup.jsonc` foi preservado em `archive/cloudflare-config/`.
- O manifesto histórico da Fase 25 foi movido para o histórico.

## Correções técnicas desta fase

`prepare-capacitor.mjs` tinha uma dependência frágil de uma tag literal antiga (`app.js?v=36.11.8`) para injetar `elo-build-info.js`. Como o `index.html` atual usa outra versão, o build poderia falhar ao trocar o cache-buster.

Agora o script encontra a tag do `app.js` independentemente da query string.

Também foram alinhados no `index.html` o meta de versão e os cache-busters de CSS para `36.12-rc6`, eliminando referências atuais a `36.11.8`.

## Fonte de versão

- APK local: `android/app/build.gradle`.
- Manifesto remoto de distribuição: `android-version.json`.

Não sincronizamos automaticamente o manifesto remoto com uma build local porque ele representa a release publicada/baixável.

## Runtime ativo

`android-rc2-guard.js` continua ativo apesar do nome histórico; ele é importado por `app-fluidity.js` e pelo Service Worker. Não foi removido.

Os módulos `app-fluidity-*` restantes também permanecem porque são importados pelo agregador.

## Dependências

O frontend usa o Firebase Web SDK por módulos CDN do `gstatic`, enquanto o npm contém somente as dependências de build/Capacitor atuais.

## Ponto de atenção ainda pendente

`gerar-apk.ps1` ainda contém caminhos portáteis específicos de uma máquina Windows. Isso não foi alterado nesta fase para não arriscar quebrar o ambiente local existente. Deve ser tornado portátil na auditoria do build.

## Testes realizados

- `node --check` em `scripts/prepare-capacitor.mjs`, `app.js`, `v36-11.js` e `app-fluidity.js`.
- Inspeção de referências para identificar arquivos JS ativos versus arquivados.

O build completo continua pendente em máquina com `node_modules`. Uma tentativa de `npm ci` no ambiente de análise excedeu o tempo limite de transporte; por isso não foi usada como evidência de build.

