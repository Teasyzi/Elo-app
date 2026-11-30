# Fase 30 — Login / Startup UX

Data: 2026-10-07
Base: Fase 29 — build-readiness

## Objetivo

Reduzir a sensação de espera após a seleção da conta Google no Android, sem alterar a arquitetura de autenticação nem o modelo de dados do Firestore.

## Diagnóstico

O caminho normal do `app.js` recebia `onAuthStateChanged`, aguardava `restoreCoupleFromProfile()` e somente depois chamava `setupSync()` e liberava o boot. Para usuários que já possuíam `elo_coupleId` no `localStorage`, essa leitura de `userProfiles/{uid}` era redundante para abrir o relacionamento.

Além disso, dois módulos de suporte também podiam iniciar recuperação da sessão em paralelo:

- `app-fluidity-hotfix-v36-12-login-stability.js`
- `app-fluidity-hotfix-v36-12-session-restore.js`

## Alterações

1. Quando existe `elo_coupleId` local e não há fluxo de convite, o `app.js` abre imediatamente o `setupSync()` e libera o boot.
2. A leitura/validação de `userProfiles/{uid}` passa para segundo plano nesse cenário.
3. O hotfix de login deixou de disparar uma recuperação explícita imediata após `signInWithCredential()`; permanece apenas um fallback tardio de 6,5 s.
4. O hotfix de recuperação de sessão teve seus disparos antecipados movidos para uma janela posterior, reduzindo leituras concorrentes durante o login normal.
5. Não houve alteração de Rules, dados do Firebase, schema ou notificações.

## Hipótese de efeito

Para contas que já têm o relacionamento salvo localmente, a interface deve sair da etapa de autenticação mais cedo, enquanto o listener do relacionamento carrega os dados reais. Em primeiro login no dispositivo, convite ou ausência de cache válido, o caminho oficial de recuperação continua disponível.

## Critério de validação

- Login Google Android continua funcional.
- Relacionamento e histórico continuam carregando.
- Nenhuma tela fica em branco.
- Não aparecem regressões no chat/mídia.
- A transição após escolher a conta parece mais imediata.
