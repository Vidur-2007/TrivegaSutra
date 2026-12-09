# Quality

Measured on 9 Dec 2026 on `main`.

| Check | Result |
| --- | --- |
| Tests | `npm run test`: 35 test files, 280 tests, all passing. Model calls are mocked; no network. |
| Types | `tsc --noEmit` clean with `strict`, `noUnusedLocals` and `noFallthroughCasesInSwitch`. |
| Lint | ESLint (Next core-web-vitals + TypeScript). 4 errors remain outside the repo folders: 3 unescaped `'` in `components/suite/Suite.tsx` and 1 `prefer-const` in `lib/engine/budget.ts`. |
| Build | `npm run build` passes: 15 routes (8 pages, 7 API routes). |
| Smoke | `scripts/smoke.sh` posts the fixture to `/api/plan` and receives `run.completed` (89 NDJSON lines in replay mode). |
| CI | `.github/workflows/ci.yml` runs lint, typecheck, test and build on every push to `main`, with mocks and no secrets. |
| Security headers | CSP, `nosniff`, `strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, Permissions-Policy (microphone self only) and HSTS; `X-Powered-By` removed. See [SECURITY.md](../SECURITY.md). |
| Repo checks | `check-branches.sh` (only main), `check-size.sh` (.git 4.5 MB), `check-secrets.sh` (no keys): all OK. |
| Accessibility | Text size, high contrast, reduced motion, easy-read font and simple view, applied before first paint. The app is available in English, Hindi and Telugu. |
