# Security Test Matrix — Relationship Contracts V1

| Area | Positive | Negative | State-dependent |
|---|---|---|---|
| synergy | member action can update | arbitrary overwrite denied | yes |
| dailyQuestion | own answer allowed | partner answer denied | yes |
| quickGame choices | own choice allowed | partner choice denied | yes |
| quickGame result seenBy | own seen flag allowed | partner seen flag denied | yes |
| social friend request | valid member flow | forged target/request denied | yes |
| social friendship | existing friend removal allowed | arbitrary friend map edits denied | yes |

`resource.data` + `request.resource.data` comparisons should be validated in an environment that supplies a real prior document state; the web Rules Playground is not the right final harness for every stateful update scenario.
