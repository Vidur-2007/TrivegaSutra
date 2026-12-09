# lib/agents — STATUS

stub — owned by session C

`index.ts` exports `runPlan`, `runReplan`, `parseRequest`, `translatePlan`, `replayRun`. They replay
`lib/contracts/fixtures.ts` through `ctx.emit` (150–500 ms delays) and return the fixture plan.
Replace freely; keep the exported names and signatures (`lib/contracts/engine.ts`).

Event ownership (Step 0): agents emit `run.started` and everything up to the end of the run, and put
run metrics in `plan.metrics`; the route (B) emits `run.completed` / `run.failed` and assigns `seq`/`ts`.

## Done
- (Step 0) stub exports

## In progress

## Blocked

## Contract requests

## Dependency requests

## Known bugs
