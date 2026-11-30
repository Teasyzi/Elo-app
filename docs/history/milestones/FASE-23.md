# Fase 23 — Contracts for Relationship State

This phase does not publish Firestore Rules and does not alter production data.

It converts the runtime audit into four explicit contracts:
- stats.synergy
- dailyQuestion
- quickGame
- social

The intent is to define the allowed state transitions before hardening the production ruleset.

Next step: implement/test the contract-specific rules, then move to pets/quests/streak and finally economy.
