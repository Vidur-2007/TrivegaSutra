# PROMPT 3 — Finish, document, deploy, submit (12:00–12:50 IST)

Feature freeze is in force: fix, test, polish and document only. Phase 3a runs in A, B and C in parallel until 12:30. Phase 3b runs in session 0 (repo root) from 12:25.

## Phase 3a — Block A (12:00–12:30)

```text
Phase 3a for session A. Feature freeze: no new features. Same ownership and rules: only app/layout.tsx, app/globals.css, app/(site)/**, components/**, lib/i18n/**, lib/client/**, lib/a11y/**, public/**.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.

1. Run the hero demo (master spec §1.1) against the real API at 375 px and on desktop, in English, Hindi and Telugu. Fix every bug. Anything you cannot fix: hide it, list it in STATUS.md.
2. Remove dead ends: no button without an action, no placeholder text, no console.log, no "coming soon".
3. Production build: zero console errors and React warnings on /, /plan, /how-it-works.
4. Accessibility check: keyboard-only hero flow; every accessibility panel option works; contrast of agent colours in both themes; screen-reader labels on icon buttons; charts have tables.
5. Read every Hindi and Telugu string once more for naturalness and consistency of terms (Mastermind, Workhorse, Devil's Advocate keep their English names with a short translated role line).
6. Tests from spec 01 §9 pass; npm run typecheck passes.
7. Commit, run scripts/check-branches.sh and scripts/check-size.sh, update STATUS.md with the definition-of-done checklist ticked or explained. Print "A DONE".
```

## Phase 3a — Block B (12:00–12:30)

```text
Phase 3a for session B. Feature freeze: no new features. Same ownership and rules: only app/api/**, lib/engine/**, lib/tools/**.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.

1. Run 5 requests back to back (3 samples, E1 budget too small, one replan): all complete or fail with clean recoverable errors; no key or raw provider error in any response or log line.
2. With ENGINE_MODE=replay and keys removed from the environment, the app still works and shows Replay.
3. Every check in spec 02 §2.5 has a passing and a failing test; npm run test and npm run typecheck pass.
4. Write lib/engine/README.md: one paragraph per engine module with the formula or algorithm, for the main README to link.
5. Commit, run scripts/check-branches.sh and scripts/check-secrets.sh, update STATUS.md with the definition-of-done checklist. Print "B DONE".
```

## Phase 3a — Block C (12:00–12:30)

```text
Phase 3a for session C. Feature freeze: no new features. Same ownership and rules: only lib/agents/**, lib/llm/**, lib/knowledge/**.

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.

1. Hero run under 60 s live: if slower, reduce tokens, parallelise more, use the fast model where quality holds. Record timings in STATUS.md.
2. Run with GROQ_API_KEY empty, then with GEMINI_API_KEY empty: completes through fallback or fails cleanly.
3. Re-run the eval; overwrite eval/REPORT.md with final numbers, date, models, commit hash. Re-record the hero run.
4. Read every prompt in lib/agents/prompts once: clear role, inputs, output, rules, example; headers correct; CHANGELOG entries real and specific. These files are judged for Prompt Clarity.
5. Copy the Mermaid diagram of the graph into lib/agents/STATUS.md.
6. Tests pass; typecheck passes. Commit, run scripts/check-branches.sh, update STATUS.md with the definition-of-done checklist. Print "C DONE".
```

## Phase 3b — Block M, session 0 in the repo root (12:25–12:45)

```text
You are session 0 on main for TRIVEGA SUTRA. Feature freeze. Your job: documentation and final verification. Same GIT RULES as every session:

GIT RULES (non-negotiable)
- This repository has exactly one branch: main. Never create, check out, or push any other branch.
- Never run: git branch <name>, git checkout -b, git switch -c, git worktree add, git stash branch, git push origin <anything other than main>.
- Never use subagents or tools with worktree isolation; they create branches.
- Commit only your own folders: git commit -m "<type>(<part>): <message>" -- <your paths>. Never git add -A or git add .
- Do not push. Only the participant pushes, with: git push origin main.
- If git reports index.lock, wait 5 seconds and retry. Never delete the lock file while another session might be committing.
- Never commit node_modules, .next, build output, .env files, videos, large images or model files. The repo must stay under 10 MB.
- Before finishing any task, run git branch -a and confirm the only branches listed are main and remotes/origin/main. If any other branch exists, stop and tell the participant.
You own: README.md, PROMPTS.md, docs/**.

Read specs/00_MASTER_SPEC.md §1, §2, §13, §14 and the three STATUS.md files, lib/engine/README.md, lib/agents/eval/REPORT.md and lib/agents/prompts/CHANGELOG.md.

1. npm run typecheck, npm run test, npm run build, scripts/smoke.sh. Report failures to me with the owning session; do not fix other folders yourself.
2. docs/ARCHITECTURE.md: Mermaid system diagram (browser → Next.js route → LangGraph graph → Gemini/Groq, engine tools, Open-Meteo), the agent graph with the send-back loop, the NDJSON event flow, fallback and replay design, folder map with owners.
3. README.md, in plain specific language, no hype words, every number from a real file:
   - TRIVEGA SUTRA, tagline, one-line pitch; Live demo link (I will give you the Vercel URL) at the very top
   - Screenshots (docs/screenshots/*.webp — I will add them)
   - The problem (quote the statement briefly) and who it helps
   - How the three agents work together (Mastermind, Workhorse, Devil's Advocate, the loop, cross-model review, deterministic engine), with the Mermaid diagram
   - Features (P0 marked), languages, accessibility options
   - Accuracy: what is computed in code (link lib/engine/README.md), what is labelled planning estimate
   - Evaluation results from REPORT.md with its date
   - How it was built: Claude Code, three parallel sessions on one branch with folder ownership, the specs and phase prompts
   - Key prompts: short excerpts and links (PROMPTS.md)
   - Tech stack; free services used; run locally (env vars, npm commands); honest limitations
4. PROMPTS.md: a two-minute guide for judges — the three prompt layers (specs → phase prompts → agent system prompts) with one short excerpt each, the prompt structure used for agents (header, role, inputs, output, rules, example), two or three real before/after iterations from CHANGELOG.md and docs/PROMPT_LOG.md, links to every prompt file.
5. docs/LINKEDIN_POST.md: first person, under 220 words: what I built in 4 hours, the problem it solves, how the three agents check each other (two sentences), one or two real numbers from REPORT.md, the live link and the repo link, then "@Syntax Squad @Hack2skill" and hashtags #PromptWars #VibeCoding #PromptEngineering #GenerativeAI #BuildWithAI #SoloBuilder.
6. Commit README.md, PROMPTS.md and docs/ with explicit paths. Run scripts/check-branches.sh, scripts/check-size.sh, scripts/check-secrets.sh. Print the submission checklist from master spec §14 with each item marked done or pending.
```

## Final 10 minutes (you, 12:40–12:50)

1. Paste any prompts not yet in `docs/PROMPT_LOG.md`; give session 0 the Vercel URL for the README.
2. 4–5 screenshots (landing, Agent Room mid-run with an objection, plan Schedule tab, Telugu view, mobile) as WebP under 200 KB each into `docs/screenshots/`; commit with explicit paths.
3. `npm run build`, `scripts/check-branches.sh`, `scripts/check-size.sh`, then `git push origin main`. Wait for Vercel, open the live link in a private window on phone and desktop.
4. Post on LinkedIn from `docs/LINKEDIN_POST.md` with a 45-second screen recording (keep the video out of the repo). Make sure the post is public and the two tags resolve to the right pages.
5. 12:50 — submit the GitHub link, live link and LinkedIn link on the Hack2skill Submissions tab. Open all three in a private window first. Keep the second attempt for emergencies only.
