# Fase 21 — Consolidação de Segurança

A Fase 21 não altera o Firebase de produção. Ela consolida o desenho das Rules depois dos testes realizados no Laboratório.

O ponto central é separar:

- dados de identidade/presença, que podem ser atualizados pelo próprio usuário;
- conteúdo do casal, que tem regras de autoria;
- estado de jogo, que precisa de transições específicas;
- economia, que deve migrar gradualmente para operações confiáveis.

O arquivo `database/firestore.rules.production-candidate-v1` é deliberadamente separado de `database/firestore.rules` para evitar publicação acidental.
