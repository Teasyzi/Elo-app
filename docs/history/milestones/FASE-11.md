# Elo — Fase 11

## Estado
Candidato de segurança por campo para `relationships/{relationshipId}`. Nenhuma Rule de produção foi publicada e nenhum dado do Firebase foi alterado.

## Entrega
- `database/firestore.rules.relationship-v1`: candidato isolado para o Nível 1.
- `database/RELATIONSHIP-SECURITY-V1.md`: contrato dos campos protegidos.

## Próximo passo
Antes de fundir esta regra ao ruleset completo, precisamos de uma forma confiável de testar operações `update` que dependem de `resource.data` + `request.resource.data`. O Playground que usamos anteriormente não forneceu um documento anterior real para esse cenário.
