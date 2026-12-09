# Prompt log

Every prompt sent to every session (master spec §13), in order.

### 09:35 · Session 0 · Foundation

Intent: Set up the single-branch repo, Next.js scaffold, every dependency, the shared contract, stubs, scripts and hooks so sessions A, B and C can build in parallel from 09:55.

Prompt:

````text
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
````

Outcome: Next.js 16.5 scaffold, all dependencies in one runtime and one dev install, shadcn (Radix, neutral) with 23 components, contracts with fixtures and 8 passing tests, engine and agent stubs, scripts and the pre-push hook, committed on `main`. typecheck, test, lint and build pass; `/`, `/plan` and `/how-it-works` return 200 in dev.
Follow-up commit: `git commit -- <paths>` on Windows (`core.filemode=false`) dropped the scripts' +x bits, and process substitution (`< <(…)`) silently failed in Git Bash, so check-branches and check-size looped over nothing. Both were fixed in `fix(scripts)`.
Deviations, all recorded in docs/DECISIONS.md:
- No `.git` or `.env.local` at start. Ran `git init` on main and added the GitHub remote. Model selection (item 6) is pending until `.env.local` exists; `scripts/list-models.mjs` does the listing.
- Scaffolded into the scratchpad, because the folder name "Part A" is not a valid npm name and the folder already held specs/.
- Specs and prompts were already in the folder (no `~/trivega-kit`).
- `@types/node` raised to ^22 (vitest 5 peer).
- `cacheComponents` turned off (it conflicts with `runtime = 'nodejs'`).
- Fixture health is 40 → 97, not 61 → 96, because of the spec 02 §2.6 formula.

Iteration: —
