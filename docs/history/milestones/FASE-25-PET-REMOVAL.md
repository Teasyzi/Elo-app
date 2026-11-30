# Fase 25 — Retirada do Pet V1 do aplicativo

## Decisão

O sistema de Pets V1 foi retirado do runtime ativo do Elo e arquivado para futura reconstrução. O recurso estava recém-implementado, sem usuários com Pets no ambiente de produção observado, e foi considerado imaturo para receber correções e regras de segurança nesta etapa.

## O que foi retirado do runtime

- Central dos Pets e Pet flutuante
- ovos, incubadora e coleção
- compra/proposta/adoção
- cuidados, XP e nome do Pet
- ações administrativas específicas de Pets
- CSS e hooks de interface exclusivos do recurso
- referências do launcher de Pet no módulo de fluidez

## O que NÃO foi feito

- nenhum documento do Firestore foi apagado;
- nenhum campo `pet*` foi removido do `relationships/7501`;
- nenhuma Rule de produção foi publicada;
- nenhum dado histórico foi destruído.

## Preservação

As versões anteriores do projeto continuam servindo como backup. A Fase 24 contém a auditoria completa do Pet V1.

## Próxima decisão sobre o banco

Depois de concluirmos a organização do Firestore, faremos uma varredura dos documentos de produção para identificar campos Pet órfãos. Como ninguém possui Pet atualmente, esses campos poderão ser removidos por uma manutenção registrada, após backup/validação.

## Futuro

Se Pets voltar ao Elo, ele deve nascer como um domínio separado e com operações confiáveis para economia, aleatoriedade, cooldown e inventário.
