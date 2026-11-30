# Decisão de segurança — `relationships/{id}`

## Não publicar ainda
A regra `relationship-v3` é um candidato de desenho, não é o ruleset completo do Elo.

Ela demonstra o alvo para perfil/presença/humor/data. Ela não libera as rotinas de negócio atuais de pets, quests, economia, quick game e social porque esses fluxos ainda escrevem diretamente no documento pai.

## Próximo bloco de implementação
1. Remover migrações automáticas do listener de bootstrap.
2. Separar operações de economia.
3. Cobrir `social.*` com regras de simetria entre dois relacionamentos.
4. Cobrir `quests` por transição.
5. Cobrir pets por transição.
6. Cobrir quick game por transição.
7. Cobrir `leaveElo` com um fluxo seguro.
8. Só então compor o ruleset final.
