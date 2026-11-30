# Elo — Fase 20: aposentadoria das migrações no runtime

A Fase 19 estabeleceu `schemaVersion = 4` como o modelo moderno.

Nesta fase, o runtime passa a respeitar esse marcador para não executar as migrações históricas M2/M3/M4 ao abrir relacionamentos modernos.

## Resultado

```text
schemaVersion < 4
  -> legado pode continuar elegível a migração histórica

schemaVersion >= 4
  -> M2/M3/M4 não executam no runtime
```

O relacionamento `7501` já está marcado com `schemaVersion: 4`, então é o caso de referência para essa validação.

## Não foi alterado

- Firebase de produção;
- Rules publicadas;
- dados do relacionamento;
- FCM;
- fluxo do APK.

## Próxima etapa

Validar o comportamento normal do app e, depois, fechar o ruleset definitivo sem precisar manter permissões amplas por causa de migrações antigas.
