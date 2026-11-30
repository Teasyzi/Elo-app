# Freeze de migrações automáticas — Proposta

Antes de ativar Rules de escrita restritas no `relationships/{id}`:

- confirmar que o relacionamento de produção não depende de M2/M3/M4;
- registrar um `schemaVersion` no relacionamento de produção;
- retirar gradualmente M2/M3/M4 do caminho de inicialização;
- manter um caminho separado para recuperação de usuários antigos;
- executar migrações privilegiadas fora do cliente quando possível.

Esta proposta não está ativada.
