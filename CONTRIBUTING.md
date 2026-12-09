# Contributing

## Branches

The repository has one branch, `main`. Do not create other branches or pull requests. Push only with `git push origin main`. The `scripts/pre-push` hook refuses any other ref.

## Folder ownership

Three parallel sessions built the app. Each one commits only its own paths, using explicit paths (`git commit -m "<type>(<part>): …" -- <paths>`, never `git add -A`).

| Owner | Paths |
| --- | --- |
| A: web | `app/**` pages, `components/**`, `lib/client`, `lib/i18n`, `lib/a11y` |
| B: engine and API | `app/api/**`, `lib/engine`, `lib/tools`, `lib/contracts`, `lib/recovery` |
| C: agents | `lib/agents`, `lib/llm`, `lib/knowledge` |
| Repo | `next.config.ts`, `eslint.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `.github/**`, `docs/**`, `scripts/**`, `README.md`, `SECURITY.md`, `CONTRIBUTING.md` |

## Commands

These are the `package.json` scripts; add no new ones.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` / `npm run start` | Production build and server |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript rules) |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUnusedLocals`, `noFallthroughCasesInSwitch`) |
| `npm run test` | Vitest, all suites |

Run one folder's tests with `npx vitest run lib/agents`.

## Repository checks (`scripts/`)

| Script | What it checks |
| --- | --- |
| `bash scripts/smoke.sh [port]` | Starts `next start`, posts the fixture to `/api/plan`, and expects `run.completed`. Use `ENGINE_MODE=replay` to make no model calls. |
| `bash scripts/check-branches.sh` | Only `main` and `origin/main` exist |
| `bash scripts/check-size.sh` | The repository stays small |
| `bash scripts/check-secrets.sh` | No keys in tracked or staged files |

## Tests

- Tests sit next to the code (`*.test.ts`, `*.test.tsx`).
- Model calls are always mocked; tests never use the network.
- `server-only` is aliased in `vitest.config.ts`.

## Before a commit

Run `npm run typecheck` and `npm run test`. Never commit `.env*`, `node_modules`, `.next`, build output, videos or large binaries.

## CI

`.github/workflows/ci.yml` runs lint, typecheck, test and build on every push to `main`, with mocks and no secrets.
