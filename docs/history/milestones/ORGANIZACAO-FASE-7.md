# Elo — Fase 7: correção do simulador / ordem das verificações

Esta fase corrige a ordem das condições de `userProfiles/{uid}`. As verificações de proprietário são avaliadas antes do `isAdmin()`, evitando uma consulta desnecessária ao documento `admins/{uid}` em operações do próprio usuário e tornando o teste do Rules Playground mais previsível.

Nada é publicado automaticamente. `firestore.rules.security-staging` continua sendo somente uma regra de teste.

Próximo teste: `update userProfiles/{UID}` com `testeSeguranca = "teste"`.
