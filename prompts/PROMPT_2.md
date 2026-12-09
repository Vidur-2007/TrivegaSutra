# PROMPT 2 — Phase 2: the rest of P0, then P1 (11:00–12:00 IST)

Send after the 11:00 checkpoint in PROMPT 1 (contract and dependency requests handled, typecheck and build green, pushed, live URL checked). Feature freeze at 12:00. Order inside each block matters: finish an item before starting the next.

Push every 20–25 minutes from your own terminal after `npm run typecheck && npm run build` pass, so the live URL keeps up. If the build breaks, find which session's folder causes it and tell only that session.

## Block A — Experience, phase 2

```text
Phase 2 for session A. Same ownership and rules as before: only app/layout.tsx, app/globals.css, app/(site)/**, components/**, lib/i18n/**, lib/client/**, lib/a11y/**, public/**.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
No npm install, no package.json edits, typecheck before every commit.

Use the real /api/plan now (mocks off). If the API returns something the UI does not expect, log request, response and field in STATUS.md, handle it gracefully, keep going.

In this order:
1. Remaining plan tabs: Risks (matrix + list with source badges), Quantities (cards with rule notes), Accessibility, Changes (version diff with objection links). "Why?" popovers on schedule blocks, budget lines and tasks. Status banner including the infeasible state with option buttons that trigger a replan.
2. What-if panel (guests, budget, date, a vendor cancels) calling /api/replan with a compact Agent Room and the new diff.
3. Exports: PDF print stylesheet, CSV and .ics (import the pure toCsv/toIcs from lib/engine), copy summary, read aloud per tab.
4. "Describe it instead": free text + voice (Web Speech, lang from current language) → /api/parse → fill form, highlight filled fields, list missing ones.
5. Language switch after a run: call /api/translate if the plan lacks that language; show translated plan content.
6. Landing story: full 5-chapter scroll-scrubbed canvas particle story with chapter index, progress, skip intro, phone notification chapter (spec 01 §2). Static fallback for reduced motion and simple view.
7. How it works page (spec 01 §4).
8. Accessibility pass: high-contrast theme complete, simple view complete, keyboard-only run of the hero flow, aria-live narration, text alternatives for charts, focus management in dialogs.
9. Mobile pass at 360 and 375 px on every page.

Commit after each item. At 11:55 stop wherever you are, commit, update app/(site)/STATUS.md (done / not done), print a summary.
```

## Block B — Platform, phase 2

```text
Phase 2 for session B. Same ownership and rules as before: only app/api/**, lib/engine/**, lib/tools/**.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
No npm install, no package.json edits, typecheck before every commit. Engine signatures stay as in lib/contracts.

In this order:
1. Finish any engine module still stubbed; make every check in spec 02 §2.5 real, including the accessibility checks and quantities.match; tests for each.
2. Routes: /api/replan (streaming), /api/parse, /api/translate (they call session C's exports), replay mode when no keys or ENGINE_MODE=replay.
3. lib/tools/weather.ts (Open-Meteo geocoding + forecast, timeout, retry, 30-min cache, out-of-range handling) and http.ts; export getWeatherRisk for session C.
4. Exports toCsv and toIcs (UTF-8 BOM, localized headers, valid ICS with CRLF and folding) with tests.
5. Engine performance: runChecks + healthScore under 50 ms for a 40-item schedule and 60 tasks (time it in a test).
6. Watch the dev server log while sessions A and C test; fix every 4xx/5xx caused by your routes.

Commit after each item. At 11:55 stop, commit, update lib/engine/STATUS.md, print a summary.
```

## Block C — Intelligence, phase 2

```text
Phase 2 for session C. Same ownership and rules as before: only lib/agents/**, lib/llm/**, lib/knowledge/**.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
No npm install, no package.json edits, typecheck before every commit. Keep lib/agents/index.ts exports unchanged and always importable.

In this order:
1. Revision mode fully wired to engine tools (schedule.place, budget.allocate, checklist.dueDates) with fix.applied events linking each change to its objection; diff in finalize.
2. Devil's Advocate LLM review sharpened: evidence with exact items, no duplicates of rule objections, permissions/crowd safety/accessibility/food safety; weather risk via getWeatherRisk from lib/tools when outdoor or mixed with a city.
3. runReplan with the affected-steps map (spec 03 §3) and a Mastermind message explaining what will change.
4. parseRequest (English, Hindi, Telugu free text) and translatePlan (ids and numbers preserved, per-field fallback) with tests.
5. Remaining playbooks (conference, wedding, corporate), remaining guides, embeddings script and hybrid retrieval with RRF.
6. Edge cases E1–E9 (spec 03 §7). Run each through try.ts. For every failure, fix the prompt or the code; when you change a prompt, bump its version and add a CHANGELOG entry with the edge case and the before/after result.
7. Record the hero and workshop runs into lib/agents/recordings; switch replayRun to them.
8. Eval: golden.json and run.ts; write REPORT.md from a real run.

Commit after each item. At 11:55 stop, commit, update lib/agents/STATUS.md, print a summary.
```

## 11:30 mid-check (you, 3 minutes)

Run the hero sample on the live URL on your phone. If the live run fails but local works, check Vercel → Deployments → Functions logs for the `/api/plan` error and paste it to session B.

## 12:00 freeze (you)

Typecheck, build, push. Open the live URL and run the hero demo once in each language. Then send PROMPT 3.
