# Security

## API keys

- Keys (`GEMINI_API_KEY`, `GROQ_API_KEY`) live only in `.env.local` / `.env` on a developer machine and in Vercel environment variables. `.env*` files are git-ignored and never committed.
- `scripts/check-secrets.sh` scans tracked and staged files for key patterns. The `scripts/pre-push` hook runs it before every push.
- Keys are never printed, logged, returned in an error, or sent to the browser.

## Model calls are server-only

- Every model client (`lib/llm/**`) and agent module (`lib/agents/**`) imports `server-only`, so the build fails if one is pulled into a client bundle.
- The browser only calls this app's own `/api/*` routes. Weather (Open-Meteo) and embedding calls are also made on the server.
- Errors shown to users are safe summaries (`code` + `safeMessage`); raw provider errors stay in the server log.

## Input validation

- Every API route reads the body with a size cap (413 above the limit) and validates it with the zod contracts in `lib/contracts`.
- Every model output is parsed with a zod schema before use; invalid output is repaired or the next model is tried.
- A guard step blocks known prompt-injection patterns in code. A fast model screens free text only when it looks suspicious.

## Rate limiting

An in-memory token bucket per IP (`app/api/_lib/rate-limit.ts`): plan and replan share 6 requests per minute; parse and translate get 20 per minute. Over the limit, the route returns 429 with `Retry-After`. It is per server instance and protects the free model quotas. It is not a security boundary.

## No data stored server-side

There is no login and no database. Event details are sent to the model providers to plan the event and are not stored on the server. Checklist ticks and settings stay in the browser's `localStorage`.

## HTTP security headers

`next.config.ts` sets these on every response:

- Content-Security-Policy (self only; data: and blob: for images; no framing; `object-src 'none'`)
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `X-Frame-Options: DENY`
- `Permissions-Policy: microphone=(self), camera=(), geolocation=()`, where the microphone is used for voice input
- `Strict-Transport-Security`

It also sets `poweredByHeader: false`.

## Reporting

Please report a vulnerability privately through GitHub's "Report a vulnerability" on this repository, not in a public issue.
