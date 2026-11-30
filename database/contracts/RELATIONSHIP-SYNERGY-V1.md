# Relationship Contract — stats.synergy

## Current writes found in the runtime
- Text message: +0.25
- Image message: +0.50
- File/audio/special chat flows: +0.25 or +0.35/+0.50 depending on the media flow
- Native quick reply: +0.25

## Security decision
`stats.synergy` is a server-like progression value but is currently incremented directly by the client. For the compatibility phase, member access must remain functional; a future hardened economy/progression layer should validate increments through trusted logic.

## Rule direction
Do not allow arbitrary assignment. Future rule should permit only constrained numeric increments, ideally after moving reward/progression mutations behind trusted backend logic.
