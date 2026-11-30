# Relationship Contract — quickGame

## Current state machine
`open -> done`

Important fields:
- `quickGame.id`
- `sequence`
- `mode`
- `options`
- `optionUserIds` (when applicable)
- `prompt`
- `choices.{uid}`
- `status`
- `createdAt`
- `createdBy`
- `finishedAt`

## Result state
`quickGameLastResult.seenBy.{uid}` is per-user acknowledgement.

## Security decision
- A user can create/select only through the game flow.
- A user may write only their own `choices.{uid}` / `seenBy.{uid}`.
- The transition to `done`, `finishedAt`, `quickStats.rounds`, `quickStats.matches` and `quickGameLastResult` should be protected as a state transition, not as arbitrary member writes.
