# Elo — instruções para o Claude Code

- Conversa em **português (Brasil)**.
- Antes de continuar o trabalho, leia **`docs/CONTEXTO-ETAPA5.md`** (estado atual, backlog, como preparar o PC, comandos, testes, preferências).
- O jogo de fazenda 3D (Recanto do Elo) está descrito em **`docs/RECANTO-DO-ELO.md`**.
- Mudanças ficam registradas em **`docs/CHANGELOG-V37.md`**.

Regras rápidas:
- Branch de trabalho: `feat/etapa5`. Commit e push nela, mensagens em português com a linha `Co-Authored-By`. **Nunca** faça merge no `main` sem o usuário pedir.
- Ideias novas: conversar e desenhar primeiro; programar só depois do "ok".
- `npm run check` para sintaxe (não `node --check`), `npm run build`, `npm test`.
- APK: gere só com `npm run android:release` e siga `docs/RELEASE.md`. Se a conferência falhar, ou se o APK não abriu num celular, não publique.
- Nada de `onclick=` inline: use `data-click` (`src/ui/actions.js`).
- Tudo que mexe em Elo Coins, vales, Bolsa ou no Elo de outra pessoa passa pelo Worker.
- Não grave, compre nem envie mensagens no Elo real `8862` (dados de produção).
