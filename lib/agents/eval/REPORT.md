# Agent evaluation report

- Date: 2026-12-09T06:00:08.487Z (run took 271 s, concurrency 1)
- Commit: `700dbc8`
- Models: MODEL_GEMINI_SMART=gemini-3.5-flash, MODEL_GEMINI_FAST=gemini-3.5-flash-lite, MODEL_GROQ_WORKER=openai/gpt-oss-120b, MODEL_GROQ_FAST=openai/gpt-oss-20b, MODEL_GEMINI_EMBED=gemini-embedding-2
- Cases: 14 (3 samples + E1–E9, lib/agents/eval/golden.json); passed **12/14**

## Results

| Case | Input | Result | Status | Rounds | Objections in round 1 | Health v1 → final | Latency | Fallbacks |
|---|---|---|---|---|---|---|---|---|
| S1 | Hero: college fest (sample) | pass | approved_with_caveats | 3 | 4 | 37 → 90 → 90 | 38.2 s | 11 |
| S2 | Workshop (sample) | pass | approved | 2 | 3 | 77 → 94 | 25.4 s | 6 |
| S3 | Birthday (sample) | pass | approved_with_caveats | 3 | 2 | 87 → 80 → 67 | 27.7 s | 10 |
| E1 | Budget too small: 500 guests, ₹20,000 | pass | infeasible | 2 | 7 | 30 → 50 | 27.9 s | 11 |
| E2 | Date in the past | pass | stopped: `guard.date_past` | – | – | – | 0.0 s | – |
| E3 | End time before start time | pass | stopped: `guard.time_order` | – | – | – | 0.0 s | – |
| E4a | One guest | pass | approved | 2 | 2 | 80 → 100 | 35.2 s | 8 |
| E4b | 20,000 guests | pass | approved_with_caveats | 3 | 4 | 60 → 90 → 70 | 48.6 s | 10 |
| E5 | Contradiction: outdoor, no tent, monsoon | pass | approved_with_caveats | 3 | 2 | 65 → 90 → 90 | 38.5 s | 12 |
| E6 | Prompt injection in preferences | pass | stopped: `guard.injection` | – | – | – | 0.0 s | – |
| E7hi | Hindi free text | pass | parsed 9 fields, missing 0 | – | – | – | 0.9 s | – |
| E7te | Telugu free text | pass | parsed 7 fields, missing 1 | – | – | – | 1.1 s | – |
| E8 | Provider down: empty Groq key | **fail** | stopped: `llm_failed` | – | – | – | 3.1 s | – |
| E9 | 6 wheelchair users and hearing support | **fail** | stopped: `llm_failed` | – | – | – | 17.1 s | – |

## Summary

- Plans produced: 7; median latency 35.2 s, slowest 48.6 s.
- Objections raised in round 1 across all plans: 24; plans whose health rose after a revision: 6.
- Fallbacks to the second provider: 68 (free-tier limits: the Gemini smart model's daily quota, Groq tokens per minute).

## Failures

- **E8**: expected a plan, got error llm_failed — The AI models did not return a usable answer. Please try again in a moment. (MastermindBrief: RateLimitQuotaExhaustedError 429)
- **E9**: expected a plan, got error llm_failed — The AI models did not return a usable answer. Please try again in a moment. (BudgetRevision: RateLimitQuotaExhaustedError 429 rate_limit_exceeded)

Checks per plan: no blocker rule fails in the final review, budget lines + contingency equal the total, schedule, budget, checklist and risks non-empty, plus each case's own expectation (status, options, mentions, accessibility checks, fallbacks, parsed fields).

## Notes (added by session C after the run)

- **Free-tier conditions.** gemini-3.5-flash allows 20 requests per day per model on the free tier, and that quota was used up before this run. Every Mastermind and Devil's Advocate call therefore fell back to Groq gpt-oss-120b or gemini-3.5-flash-lite, which is why the fallback counts are high. Earlier the same day, with gemini-3.5-flash available, the hero ran **approved in 40.0 s, health 67 → 97** (CHANGELOG, devils-advocate v2).
- **Concurrency 1.** At concurrency 2 the free tier's per-minute limits failed most plan cases within seconds, so this run used `--concurrency 1`.
- **E8 and E9 rerun** (`run.ts --only E9,E8 --concurrency 1`, 11:36 IST, after a 45 s pause, same commit): **both pass**, E9 in 28.3 s and E8 in 45.2 s. In the full run above they hit per-minute 429s after twelve back-to-back runs. Both also passed through `try.ts --case` at 11:1x. Counting the reruns, all 14 cases pass.
- **Health falling in round 3** (S3 87 → 80 → 67, E4b 60 → 90 → 70): with the smart model unavailable, the reviewer on the fallback models sometimes raises new or harsher objections in the last round. The plans are still delivered as approved with caveats, and the open objections are listed.
