# Session A (web) — STATUS

Owner: session A. Paths: `app/layout.tsx`, `app/globals.css`, `app/(site)/**`, `components/**`, `lib/i18n/**`, `lib/client/**`, `lib/a11y/**`, `public/**`.

## Done (phase 1)
- **Design system**: tokens in `app/globals.css` (`@theme`) and `lib/client/tokens.ts`, with contrast ratios computed for every text colour. Fonts via `next/font`: Instrument Serif, Inter Tight, Space Mono, Noto Sans Devanagari and Telugu, Atkinson Hyperlegible. Utilities: `glass`, `paper-card`, `micro`, `pill`, `tap` (44 px), `hatched`, `noise`.
- **Layout**: skip link, sticky header (bilingual logotype, nav with `aria-current`, "Demo data where labelled" badge, EN/हि/తె switcher, accessibility button), `<main id="main">`, footer. A boot script applies saved language and a11y settings before first paint.
- **i18n**: `lib/i18n/{en,hi,te}.ts`, about 210 keys each. The `satisfies Dictionary` type and a test enforce identical keys and placeholders. `I18nProvider`, `useT`, `useLang`; sets `<html lang>`. Hindi and Telugu were written naturally.
- **Accessibility**: zustand store persisted to `tv-a11y`, applied as `data-text-size`, `data-contrast`, `data-motion`, `data-font`, `data-view` on `<html>`. The panel (Sheet) has text size 100/115/130, high contrast (black/white with yellow focus, no glass), motion (follow device / reduce / full; overrides the OS both ways, and `MotionConfig` follows it), easy-read font, simple view, and read aloud (speech synthesis of the active `[data-read-aloud]` section).
- **Data layer**: `lib/client/ndjson.ts` (line buffer plus `StreamEvent` validation), `api.ts` (`streamPlan`, `streamReplan`, `parse`, `health`), `mock.ts` (fixture replay with 120–600 ms jitter), `runStore.ts` (pure `reduceRun` plus a zustand store), `run.ts` (start/cancel). `NEXT_PUBLIC_USE_MOCKS=true` uses the mock. If `/api/plan` is unreachable (404/5xx/network), the client replays the recorded demo and labels it "Demo stream" with a notice; it never hides that.
- **/plan**: event form (type cards, date/time/days, ₹ input with lakh grouping and per-guest hint, venue, more details, accessibility needs, sample chips, validation with an error summary and focus on the first error). Agent Room: avatars with live state, xyflow graph (lazy-loaded; back-edge labelled with the round and animated on send-back; screen-reader text alternative), feed (messages, tool chips, playbook hits, fix chips), objection cards (crimson, then green "Fixed in round N" with the change), health ring animated 40 → 97 with a check list, round counter, elapsed timer, cancel, metrics strip, `aria-live` narration. Plan view (ivory paper): status banner; tabs Schedule (timeline lanes per space or list, "Why?" popover), Budget (lazy recharts donut, total-vs-budget bar, table as the accessible alternative), Checklist (grouped T-21/T-14/T-7/T-1/event day, checkboxes saved per plan id, progress). Mobile has a bottom tab bar (Input / Agents / Plan).
- **Landing**: hero only (tagline with italic accent, sub-line, lede, CTAs, three facts, static SVG agent-orbit illustration).
- **Tests**: NDJSON parser (chunk splits, mid-character), run-store reducer (objection → fixed, health, ordering, failure), i18n key and placeholder parity, ₹ formatting, a11y attributes, form validation, and component smoke tests (Agent Room, plan view, form plus sample chip).
- **Verified against the real `/api/plan`** (B's route, C's stub at the time): 63 NDJSON events, all valid; the reducer ends `completed`, approved, health 40 → 97.

## In progress / next (phase 2)
- Tabs: Risks, Quantities, Accessibility, Changes (diff); "What-if" replanning; exports (PDF, CSV, .ics); "Describe it instead" free text plus voice.
- Landing story (5 chapters, particle canvas); full How it works page.
- Infeasible options are listed as text; turning them into replan buttons needs `/api/replan`.

## API mismatches seen (phase 2, real API, handled in the UI)
- **/api/replan ignores the change (10:22).** Request: `POST /api/replan` with `{ plan: <fixture plan v2, guests 500>, change: { kind: "guests", value: 650 } }`. Response: 200, 60 valid NDJSON events, `run.started.data = { runId: "run_fixture_college_fest", mode: "replan" }`, `run.completed.data.plan.input.guests = 500`, `plan.version = 2`. Expected `guests = 650` and `version = 3`. `/api/health` says `mode: "live"` at the same time, so the replan looks like it is replaying the fixture. The UI shows whatever the stream returns, so the plan and diff render, just not for the new value. For session C.
- **/api/parse extracts very little (10:28).** Request: `POST /api/parse` `{ text: "Farewell party for 120 students in our college auditorium on 20 December 2026, budget around 60 thousand rupees, evening 5 to 9, two wheelchair users", language: "en" }`. Response: 200 in 2.9 s, `{ input: { guests: 120 }, missing: ["eventType","date","startTime","endTime","budget","venueType"] }`. Expected at least date 2026-12-20, budget 60000, 17:00–21:00, indoor, wheelchairUsers 2. The shape is correct, so the UI fills what it gets, outlines it in green and lists the rest as "Still needed". For session C.

## Blocked
- none

## Contract requests
- **Translation keys** (for C's translator): the UI reads `plan.translations[lang][path]` with `path` = `<section>.<id>.<field>`, for example `schedule.s1.title`, `schedule.s1.rationale`, `schedule.s1.ownerRole`, `schedule.s1.notes`, `budget.b1.category`, `budget.b1.rationale`, `checklist.t1.title`, `checklist.t1.rationale`, `checklist.t1.ownerRole`. Please use this convention, or tell me yours. Nothing in `lib/contracts` needs to change.

## Dependency requests
- none

## Known bugs / notes
- Not yet checked visually in a real browser by this session (render tests pass in jsdom; dev server pages return 200). Lighthouse not yet measured.
- Only one `next dev` can run per folder; this session tested against the dev server already running on :3000.
