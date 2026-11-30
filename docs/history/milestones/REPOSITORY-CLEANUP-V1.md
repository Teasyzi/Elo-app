# Elo — Limpeza estrutural v1

## Mantidos no runtime
- Firebase Auth/Firestore
- `relationships`, `userProfiles`, `admins`, `eloSocialChats`
- módulos ativos de `app-fluidity`
- Capacitor/Android
- Cloudflare Worker/R2

## Aposentados anteriormente
- Pet V1
- Firebase Functions não implantadas
- scripts JS sem referências atuais foram arquivados nas fases anteriores

## Próximas candidatas a revisão
- `www/` como artefato gerado (avaliar remoção do rastreamento no GitHub depois de confirmar o fluxo de deploy Web)
- regras candidatas/staging em `database/` podem ser movidas para `database/archive/rules/` quando a regra final for escolhida
- `database/rules-history/firestore-notifications.rules.txt` pode ser arquivado após consolidar sua documentação
- `users` e `artifacts` no Firestore permanecem intactos até a limpeza de dados ser aprovada

## Regra de segurança operacional
Nenhuma coleção ou dado do Firebase é removido apenas por aparência de legado. A remoção precisa ter confirmação de referências, backup e registro de migração.
