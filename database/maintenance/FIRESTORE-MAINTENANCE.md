# Manutenção do Firestore

## Regra principal
Mudanças destrutivas e migrações devem ser feitas como operações explícitas, registradas e reversíveis sempre que possível.

## Marcar um relacionamento como Schema 4
No Firestore Console:
1. `relationships`
2. abrir o documento do relacionamento
3. `Adicionar campo`
4. Nome: `schemaVersion`
5. Tipo: `int64` (ou número inteiro)
6. Valor: `4`
7. Salvar

Não modificar outros campos nessa operação.

## Relacionamentos antigos
Não marcar como Schema 4 apenas porque parecem completos. Primeiro confirmar que não dependem de migração M2/M3/M4.
