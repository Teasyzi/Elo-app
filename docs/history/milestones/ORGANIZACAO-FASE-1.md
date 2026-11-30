# Elo — Organização Fase 1

## Objetivo

Reduzir a poluição da raiz do projeto sem alterar o comportamento do aplicativo.

## Alterações desta fase

- Arquivados JS sem referências atuais encontradas na auditoria estática.
- Arquivados changelogs `V36*` na documentação histórica.
- Arquivadas anotações antigas de Android.
- Criada a pasta `database/` para futura documentação do Firestore.
- Não foram alterados Firebase Rules, Firestore, APK, `www/`, Service Worker ou código ativo.
- `functions/` foi mantido temporariamente para evitar alteração de configuração antes da remoção formal do legado.

## Próxima fase

1. Consolidar a documentação do Firestore.
2. Criar uma única fonte de verdade para versão do app.
3. Revisar `firebase.json` e retirar `functions/` da configuração quando a remoção for validada.
4. Tratar `www/` como saída de build.
5. Só depois revisar as Rules do Firestore.
