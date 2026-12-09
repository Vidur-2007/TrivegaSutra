# PROMPT 1 — Step 0 and Phase 1 (09:35–11:00 IST)

Four prompts: Block 0 for one session in the repo root, then Blocks A, B, C for three parallel sessions in the same folder. Copy the text inside each fence. Log every prompt you send in `docs/PROMPT_LOG.md` (format in master spec §13).

## Before Block 0 (you, 3 minutes)

```bash
# keep the 7 kit files outside the repo for now
mkdir -p ~/trivega-kit && cp -r specs prompts ~/trivega-kit/    # wherever you saved them

cd ~   # or your projects folder
gh repo create trivega-sutra --public --clone --description "TRIVEGA SUTRA — three AI agents plan, check and fix your event"
cd trivega-sutra

# keys for this machine only (never committed)
printf "GEMINI_API_KEY=...\nGROQ_API_KEY=...\n" > .env.local

claude
```

Switch Claude Code to accept-edits mode (Shift+Tab). Read the commands it runs.

## Block 0 — session 0, repo root (target 20 minutes)

```text
You are session 0, the integrator for TRIVEGA SUTRA. You set up the foundation that three parallel Claude Code sessions will build on, all in this one folder, on the single branch main.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
(For Step 0 only, you may stage the full scaffold with explicit paths, since you own every file at this point.)

1. Read ~/trivega-kit/specs/00_MASTER_SPEC.md fully and skim 01, 02, 03 in the same folder.

2. Make sure HEAD points at main before the first commit: git symbolic-ref HEAD refs/heads/main. The folder holds only .git and .env.local.

3. Scaffold Next.js here with the official command: npx create-next-app@latest . --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm (answer defaults to any prompt). If it refuses because the folder is not empty, scaffold into /tmp/tv-scaffold and move everything (including dotfiles) into this folder, keeping .env.local.

4. Install every dependency in ONE npm install command (the sessions are not allowed to install anything later):
   motion lenis @xyflow/react recharts zustand @tanstack/react-query lucide-react sonner cmdk clsx tailwind-merge class-variance-authority three @react-three/fiber @langchain/langgraph @langchain/core @langchain/google-genai @langchain/groq zod javascript-lp-solver graphology date-fns minisearch nanoid server-only
   and dev dependencies in one command: vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event tsx dotenv @types/three
   If a package name does not exist, find the correct current name, install it, and record the substitution in docs/DECISIONS.md.
   Then run npx shadcn@latest init (defaults, neutral) and add in one command: button card tabs dialog sheet slider switch select input textarea label tooltip badge progress dropdown-menu toggle-group popover separator scroll-area accordion checkbox radio-group.

5. Config: tsconfig strict; vitest.config.ts (jsdom, @ alias, setup file with jest-dom); package.json scripts: dev, build, start, lint, typecheck (tsc --noEmit -p .), test (vitest run). .gitignore must ignore .env* but keep !.env.example, plus .next, node_modules, coverage, .vercel.

6. List models available to my keys (read them from .env.local, never print them): GET https://generativelanguage.googleapis.com/v1beta/models?key=$GEMINI_API_KEY and GET https://api.groq.com/openai/v1/models with Authorization: Bearer $GROQ_API_KEY. Choose MODEL_GEMINI_SMART (newest stable Gemini Flash), MODEL_GEMINI_FAST (Flash-Lite), MODEL_GEMINI_EMBED (current embedding model), MODEL_GROQ_WORKER (strongest Groq model with reliable structured/JSON output), MODEL_GROQ_FAST (small fast model). Append the five MODEL_ lines to .env.local, write .env.example with every variable name and the chosen model IDs but empty keys, and record choices and reasons in docs/DECISIONS.md.

7. Write lib/contracts exactly per master spec §8 and spec 02 §2: schemas.ts (all zod schemas and inferred types, including Playbook, BudgetProposal, ScheduleRules, PlanDraft, CheckResult), engine.ts (TypeScript types of the engine function signatures), fixtures.ts (the college-fest sample input dated 21 days from today, outdoor, Hyderabad, 4 wheelchair users, hearing support; plus one realistic complete StreamEvent[] run: Mastermind brief and 4 steps, Workhorse drafts, Devil's Advocate round 1 with 3 real-looking objections — a stage overlap, budget lines summing over budget, no setup slot — fixes in round 2, health 61 then 96, approved), index.ts. Add a test that every fixture event parses with its schema.

8. Write stubs that other sessions will replace, so everything compiles and runs from the start:
   - lib/engine/index.ts exporting every function from spec 02 §2 with simple working placeholder logic (correct types, naive but non-crashing); add lib/engine/STATUS.md saying "stub — owned by session B".
   - lib/agents/index.ts exporting runPlan, runReplan, parseRequest, translatePlan, replayRun that replay fixtures.ts with 150–500 ms delays through ctx.emit and return the fixture plan; add lib/agents/STATUS.md "stub — owned by session C".
   - app/layout.tsx and app/globals.css minimal but valid (session A will own them). Move the scaffolded app/page.tsx to app/(site)/page.tsx (two pages for "/" would break the build) and create app/(site)/plan/page.tsx and app/(site)/how-it-works/page.tsx as one-line placeholders.

9. Write scripts/check-branches.sh (fails if any local or remote branch other than main exists), scripts/check-size.sh (prints tracked size with git ls-files and du; fails above 8 MB), scripts/check-secrets.sh (patterns from master spec §10, tracked and staged files), scripts/smoke.sh (starts next start on a port, POSTs the fixture input to /api/plan, asserts a run.completed line, stops). Make them executable. Install .git/hooks/pre-push that runs check-branches, check-size and check-secrets and refuses any push whose remote ref is not refs/heads/main.

10. Create docs/PROMPT_LOG.md (with this prompt logged as the first entry, "09:35 · Session 0 · Foundation"), docs/DECISIONS.md, docs/ARCHITECTURE.md (heading only). Copy ~/trivega-kit/specs and ~/trivega-kit/prompts into this repo.

11. Verify: npm run typecheck, npm run test, npm run build all pass. Start npm run dev briefly and confirm / renders.

12. Commit with explicit paths (everything except .env.local): "chore: foundation — Next.js scaffold, contracts, stubs, scripts". Run scripts/check-branches.sh and scripts/check-size.sh. Print: the exact push command for me, the chosen models, and a one-line summary. Then stop.
```

## After Block 0 (you, 5 minutes)

1. `git push -u origin main`
2. GitHub repo → Settings → Code security: turn off Dependabot security updates and version updates.
3. Vercel → Add New → Project → import `trivega-sutra` → framework Next.js (auto) → Environment Variables: `GEMINI_API_KEY`, `GROQ_API_KEY` and the five `MODEL_` values → Deploy. From now on every push to main redeploys. Note the URL.
4. Open three terminals in the same repo folder, run `claude` in each, switch to accept-edits mode, and paste Blocks A, B and C.

## Block A — Experience (09:55–11:00)

```text
You are session A of TRIVEGA SUTRA. You build the web experience. You own only: app/layout.tsx, app/globals.css, app/(site)/**, components/**, lib/i18n/**, lib/client/**, lib/a11y/**, public/**. Two other sessions are editing other folders of this same app right now.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
Also: never run npm install or edit package.json (write dependency requests in your STATUS.md); never leave a saved file with a broken import or type error; run npm run typecheck before every commit; if the typecheck fails in another session's folder, do not touch it — tell me.

Read specs/00_MASTER_SPEC.md and specs/01_SPEC_WEB.md now.

Phase 1 goal: by 11:00 a user can open /plan, tap the college-fest sample, press "Plan with three minds", watch the Agent Room run (mock stream first, real /api/plan as soon as it works), and see the plan in Schedule, Budget and Checklist tabs — in English, Hindi and Telugu, with the accessibility panel working.

1. Design tokens, fonts (next/font) and globals per spec 01 §1; layout with header (bilingual logotype, nav, language switcher, accessibility button), skip link, main landmark, footer.
2. lib/i18n with en, hi, te dictionaries (identical typed keys) and provider; every string you write goes through t(). Write the Hindi and Telugu strings yourself, naturally, not word by word.
3. lib/a11y store and AccessibilityPanel: text size, high contrast, reduce motion, easy-read font, simple view, read aloud; applied via data attributes on <html>.
4. lib/client: NDJSON streaming client, mock replay of fixtures, run store (spec 01 §7). Use the real /api/plan when NEXT_PUBLIC_USE_MOCKS is not "true".
5. /plan page: input form with sample chips and validation; Agent Room (avatars, xyflow graph, feed, objection cards turning green on fix, health score, round counter, aria-live narration); plan view with status banner and tabs Schedule, Budget (donut + table), Checklist (grouped, checkboxes, progress, saved locally).
6. Landing page: hero only for now (tagline, sub-line, CTA, static illustration); the full story comes in phase 2.
7. Tests from spec 01 §9 for the parser, store and i18n key parity.
8. Commit in small steps with conventional messages. Update app/(site)/STATUS.md. Print a 5-line summary and stop.
```

## Block B — Platform (09:55–11:00)

```text
You are session B of TRIVEGA SUTRA. You build the API routes, the deterministic rules engine and tools. You own only: app/api/**, lib/engine/**, lib/tools/**. Two other sessions are editing other folders of this same app right now.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
Also: never run npm install or edit package.json (write dependency requests in your STATUS.md); never leave a saved file with a broken import or type error; run npm run typecheck before every commit; if the typecheck fails in another session's folder, do not touch it — tell me. Keep the exported signatures of lib/engine exactly as in lib/contracts; session C is calling them.

Read specs/00_MASTER_SPEC.md and specs/02_SPEC_API.md now.

Phase 1 goal: by 11:00 /api/plan streams a full run (C's stub now, C's real graph as soon as it lands) and the engine is real and tested.

1. /api/health and /api/plan per spec 02 §1: NDJSON streaming with seq/ts, contract validation, safe errors, abort handling, heartbeat, maxDuration 300, Node runtime. Verify with curl -N that lines arrive progressively.
2. Engine, in this order, each with tests before moving on: checks.ts and health.ts (session C needs these first), quantities.ts, budget.ts (javascript-lp-solver; read its README/typings in node_modules first; add a local type declaration under lib/engine if it has none), schedule.ts, checklist.ts (graphology), diff.ts. Until C's playbooks exist, use a small default playbook constant in your tests only.
3. Rate limiting and input caps per spec 02 §1.
4. Commit after each engine module. Update lib/engine/STATUS.md (what is real, what is still stubbed). Print a 5-line summary and stop.
```

## Block C — Intelligence (09:55–11:00)

```text
You are session C of TRIVEGA SUTRA. You build the three agents. You own only: lib/agents/**, lib/llm/**, lib/knowledge/**. Two other sessions are editing other folders of this same app right now.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
Also: never run npm install or edit package.json (write dependency requests in your STATUS.md); never leave a saved file with a broken import or type error; run npm run typecheck before every commit; if the typecheck fails in another session's folder, do not touch it — tell me. Keep the exported names and signatures of lib/agents/index.ts exactly as the stub has them; session B's route calls them. lib/agents/index.ts must keep working (falling back to the stub replay) until your real graph runs end to end.

Read specs/00_MASTER_SPEC.md and specs/03_SPEC_AI.md now.

Phase 1 goal: by 11:00 runPlan runs the real LangGraph graph live for the college-fest sample: guard → mastermind → workhorse → devils_advocate → (send back) → finalize, emitting valid StreamEvents, with at least one real objection fixed or an honest clean pass.

1. Before writing code, open the installed type definitions of @langchain/langgraph, @langchain/google-genai and @langchain/groq and note in lib/agents/STATUS.md the exact APIs you will use: StateGraph/Annotation, conditional edges, config.configurable, withStructuredOutput options per provider, usage metadata.
2. lib/llm: clients from env, structured() with zod repair retry, provider fallback, timeouts, backoff, metrics (spec 03 §2).
3. lib/knowledge: playbooks for college_fest, workshop, birthday and generic first (spec 03 §5; all numbers labelled planning rules of thumb), 6 guides, MiniSearch retrieval (embeddings come in phase 2).
4. lib/agents/prompts: guard, mastermind, workhorse-schedule, workhorse-budget, workhorse-checklist, workhorse-risks, devils-advocate, with headers, plus CHANGELOG.md.
5. lib/agents/graph.ts with all nodes and edges (spec 03 §3), calling the engine from lib/engine (session B is replacing the stubs as you go; code against the signatures).
6. A local runner lib/agents/scripts/try.ts (npx tsx, loads .env.local) that runs the sample and prints events in colour. Run it live until a full run completes.
7. Switch lib/agents/index.ts from the stub to the real graph once a full live run completes; keep replayRun on fixtures for now.
8. Tests with mocked models: loop routes back and stops at round 3; structured() repair then fallback.
9. Commit in small steps. Update lib/agents/STATUS.md (APIs used, what works, model latencies). Print a 5-line summary and stop.
```

## 11:00 checkpoint (you)

1. In each session's STATUS.md, read "Contract requests" and "Dependency requests". Install requested packages yourself in a fourth terminal (`npm install <pkg>`), commit `package.json` and `package-lock.json` with explicit paths.
2. Run `npm run typecheck && npm run build`. If green: `git push origin main`. Check the Vercel deploy and run the sample once on the live URL.
3. Then send PROMPT 2.
