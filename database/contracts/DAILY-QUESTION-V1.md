# Relationship Contract — dailyQuestion

## Shape
`dailyQuestion.date`
`dailyQuestion.question`
`dailyQuestion.answers.{uid}`

## Current client behavior
- The app creates/refreshes the daily question object for the current date.
- A user writes only `dailyQuestion.answers.{currentUser.uid}`.
- The app can also set `dailyQuestion.question` when the date rolls over.

## Security decision
A user must never be able to overwrite the partner's answer. The next hardened rule should constrain the changed answer key to `request.auth.uid` and validate the question/date transition separately.
