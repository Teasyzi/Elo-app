# `admins/{uid}`

Documento de autorização administrativa.

## Campos observados

- `enabled` — boolean
- `role` — string, por exemplo `developer`

## Regra conceitual

A autorização administrativa deve ser derivada deste documento e, futuramente, também pode ser migrada para custom claims quando fizer sentido. Por enquanto, o modelo existente permanece.

## Sandbox

O código usa IDs derivados como:

- `relationships/__admin_{uid}`
- `relationships/__admin_partner_{uid}`

Esses documentos são ambientes de teste administrativo e **não devem ser classificados como lixo automaticamente**.
