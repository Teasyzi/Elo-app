# Manutenção — remoção futura dos campos Pet V1

A remoção do recurso do cliente não altera automaticamente o Firestore. Antes de apagar campos `pet`, `petActiveId`, `petCollection`, `petEggInventory`, `petEggProposal` e `petIncubator`, fazer uma leitura dos relacionamentos de produção e confirmar se algum documento ainda depende deles.

Procedimento futuro:

1. listar os relacionamentos ativos;
2. localizar qualquer campo `pet*`;
3. confirmar que não há Pet ativo, proposta, ovo ou incubadora;
4. criar backup;
5. executar migração de limpeza registrada;
6. validar que o runtime não tenta recriar os campos;
7. atualizar o schema/documentação.

Nenhuma dessas ações foi executada na Fase 25.
