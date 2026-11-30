# Fase 26 — Source of Truth e limpeza de cache

Mudanças controladas:
- atualizada a versão interna do runtime Web para `36.12-rc6`;
- normalizadas as URLs versionadas do `index.html`;
- removida a entrada duplicada de `app-fluidity.js` no pre-cache do Service Worker;
- simplificado o nome do cache para a revisão canônica;
- documentação de fonte de verdade do repositório adicionada.

Não houve alteração no Firebase nem nas Rules publicadas.

- `www/` deixou de ser mantido no repositório de trabalho; foi adicionado ao `.gitignore` porque é gerado automaticamente pelo `scripts/prepare-capacitor.mjs`.
