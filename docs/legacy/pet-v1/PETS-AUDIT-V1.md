# Elo — Fase 24: Auditoria profunda do sistema de Pets

## Escopo
Auditoria estática da implementação atual de Pets em `app.js` e `v36-11.js`, usando a cópia da Fase 23. Nenhuma escrita no Firebase foi executada por esta auditoria e nenhum código de produção foi alterado.

## Estrutura atual observada
O relacionamento concentra o sistema de Pets em campos do documento principal:

- `pet`
- `petActiveId`
- `petCollection`
- `petEggInventory`
- `petEggProposal`
- `petIncubator`

Há compatibilidade com formatos antigos usando `pet.status === 'proposal'` e `pet.status === 'egg'`.

## Achados críticos

### P1 — economia de ovos é confiada ao cliente
`proposeEggAdoption()` calcula preço/contribuições no cliente e grava `petEggProposal` diretamente.

Risco: um cliente adulterado pode tentar enviar `eggType`, `price` ou `contributions` incompatíveis com o catálogo.

A regra futura deve validar, no mínimo:
- `eggType` pertence ao catálogo permitido;
- `price` corresponde ao preço oficial do ovo;
- `mode` é `split` ou `full`;
- `proposedBy == request.auth.uid`;
- os UIDs das contribuições pertencem aos dois membros;
- a divisão corresponde ao modo e preço oficiais.

### P1 — incubação e cuidados usam relógio do cliente
`startEggIncubation()` e `careForEgg()` usam `Date.now()` para `startedAt`, cooldown e atividade.

Risco: alterar o relógio do aparelho pode antecipar cooldowns.

Plano: migrar os eventos críticos para Firestore Timestamp / `request.time` ou backend confiável antes de tratar cooldown como mecanismo de segurança.

### P1 — eclosão e XP são calculados no cliente
`hatchPetEgg()` escolhe a raridade com `Math.random()` no cliente e monta o Pet completo no cliente.
`careForPet()` também incrementa XP no cliente.

Risco: com regras permissivas, o cliente pode forjar progresso, XP, pet raro e estado do pet.

Plano: manter a UI no cliente, mas mover o resultado autoritativo para uma camada confiável quando a economia/coleção estiver protegida.

### P1 — `petCollection` e `pet` duplicam o mesmo estado
O Pet ativo é mantido em `pet` e também copiado para `petCollection`.

Risco: divergência entre o registro ativo e o item da coleção.

Não migrar ainda. Primeiro mapear todos os consumidores e decidir se o modelo final será:
`petActiveId + petCollection`, ou subcoleção `pets/{petId}`.

### P1 — troca do Pet ativo regrava a coleção inteira
`setActivePet()` lê toda a coleção, modifica o ativo e grava `pet`, `petActiveId` e `petCollection` juntos.

Risco: updates concorrentes podem perder alterações feitas pelo outro dispositivo.

Plano: reduzir payload e usar uma estrutura de pet por documento quando o sistema crescer.

## Achados de lógica / UX

### P2 — propostas de ovo não são atômicas na criação
`proposeEggAdoption()` usa `updateDoc()` depois de uma leitura local e não reserva a proposta com transação.

Risco: dois dispositivos podem substituir uma proposta concorrente.

Plano: usar transação para "criar somente se não houver proposta".

### P2 — cancelamento e rejeição compartilham a mesma operação
`cancelPetProposal()` e `rejectPetProposal()` removem o mesmo estado. Isso funciona, mas não registra quem rejeitou/cancelou nem o motivo.

Plano: manter simples na V1 ou registrar `resolvedBy`, `resolvedAt`, `resolution` em versão futura.

### P2 — nome do Pet usa o campo `pendingName` dentro do objeto `pet`
É funcional, mas cria uma máquina de estado dentro do mesmo objeto do Pet ativo.

Plano: manter na V1; no futuro pode virar `petRenameProposal` separado.

### P2 — IDs são gerados no cliente com timestamp + Math.random
Funciona na prática, mas não é uma identidade autoritativa.

Plano: adotar IDs do Firestore ou UUID consistente quando a coleção for normalizada.

## Achados positivos

- Operações de incubação/cuidado/eclosão usam transações do Firestore, reduzindo conflitos simples entre dispositivos.
- O código verifica saldo novamente na aprovação e no aceite do nome, em vez de confiar apenas na checagem visual do cliente.
- Cooldowns existem e são aplicados no cliente; falta apenas torná-los autoritativos.
- O sistema possui um Sandbox ADM e um reset específico de Pets, úteis para testes seguros.
- O catálogo de ovos e pets está centralizado em constantes, o que facilita transformar o catálogo em fonte única.

## Estrutura alvo — proposta, não aplicada

### V1 conservadora
Manter o documento `relationships/{id}` e proteger os campos:

- `petEggProposal`
- `petEggInventory`
- `petIncubator`
- `pet`
- `petActiveId`
- `petCollection`

sem migrar a estrutura imediatamente.

### V2 futura, quando o sistema amadurecer
Avaliar:

`relationships/{relationshipId}/pets/{petId}`
`relationships/{relationshipId}/petState/incubator`
`relationships/{relationshipId}/petState/inventory`
`relationships/{relationshipId}/petProposals/{proposalId}`

Isso reduziria o risco de regravar um objeto grande do relacionamento e permitiria regras por documento.

## Ordem recomendada

1. Validar fluxo completo em Sandbox ADM.
2. Corrigir inconsistências de lógica descobertas nos testes.
3. Criar Rules específicas para propostas/inventário/incubadora.
4. Testar concorrência em dois dispositivos.
5. Só depois decidir sobre subcoleções.
6. Só depois integrar a economia confiável.

## Não fazer nesta fase

- Não publicar Rules de Pets.
- Não migrar o `7501`.
- Não apagar dados de Pets antigos.
- Não mover Pets para subcoleções ainda.
