# `userProfiles/{uid}`

Perfil/configuração por usuário. O documento é identificado pelo mesmo UID usado no Firebase Authentication.

## Campos observados no código atual

| Campo | Tipo observado | Função |
|---|---|---|
| `uid` | string | Identidade do documento/usuário. Deve corresponder ao ID do documento. |
| `coupleId` | string/null | Relacionamento atual do usuário. É a referência principal usada pelo cliente. |
| `name` | string | Nome usado no Elo. |
| `displayName` | string | Nome vindo da conta Google/conta de autenticação. |
| `email` | string | E-mail da conta. |
| `photoUrl` | string | Foto do usuário. |
| `appearance` | map | Tema/aparência e temas desbloqueados. |
| `notificationPrefs` | map | Preferências de notificações. |
| `pushPrimaryPlatform` | string | Plataforma primária de push (`android`/`web`). |
| `pushPrimaryUpdatedAt` | number | Momento da última alteração da plataforma de push. |
| `androidAppVersionName` | string | Versão reportada pelo APK. |
| `androidAppVersionCode` | number | Código reportado pelo APK. |
| `androidAppRemovedAt` | number | Momento em que o APK foi marcado como removido. |
| `adminSandbox` | map | Estado do sandbox administrativo quando aplicável. |
| `updatedAt` | timestamp/number | Atualização do perfil; ainda há mais de um formato no código legado. |

## Subcoleção `fcmTokens/{tokenId}`

Campos observados:

| Campo | Tipo | Função |
|---|---|---|
| `token` | string | Token FCM. |
| `platform` | string | `web`, `android` ou equivalente. |
| `source` | string | Origem do registro do token. |
| `updatedAt` | timestamp | Última atualização. |
| `userAgent` | string | User-agent do cliente web/app no momento do registro. |

## Segurança desejada

- leitura do próprio perfil apenas pelo próprio UID ou administração apropriada;
- alteração de campos de identidade restrita ao próprio usuário e, quando necessário, a campos específicos;
- `uid` imutável;
- `coupleId` não deve ser alterado livremente pelo usuário;
- tokens somente pelo próprio usuário/fluxo autorizado.
