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

## Done (phase 2, against the real API)
1. **Plan tabs**: Risks (5×5 severity × likelihood matrix as a table, plus a list with rule / AI review / weather source badges), Quantities (8 cards and "How these were counted" rule notes), Accessibility (stated needs, accessible seats, matching tasks and budget lines, a11y checks from the last review), Changes (before → after, reason, linked objection title and check id). "Why?" popovers on schedule blocks, budget lines and tasks. The status banner covers approved, caveats and infeasible; options that carry a `change` are buttons that start a replan.
2. **What-if panel**: guests, budget, date, or a vendor cancels (category picker), with validation. Calls `/api/replan` and shows a compact Agent Room (avatars, narration, health trail) while it runs, then the new diff. If `/api/replan` is unreachable, the previous plan is restored and a toast explains why. Recorded runs are not replayed for a replan, because that would show the wrong event.
3. **Exports**: Save as PDF (a print-only layout with every section; app chrome hidden), checklist CSV and calendar .ics (pure `toCsv`/`toIcs` from `lib/engine/export`, so the solver isn't bundled), copy a plain-text summary, read the current tab aloud in the current language.
4. **Describe it instead**: free text, or voice through Web Speech with `lang` from the current language (en-IN, hi-IN, te-IN), → `/api/parse`. Fills the form, outlines filled fields in green (cleared when you edit them), lists missing fields by their labels, and moves focus to the result.
5. **Language switch after a run**: if the plan has no `translations[lang]`, calls `/api/translate` once per plan version and language, merges the result into the stored plan, and shows a "Translating…" badge (then "English" if nothing came back). Fixed `planText`: plan text is always English, with other languages in `translations[lang]`, even when `plan.language` is hi or te. The brief summary now appears under the plan title.
6. **Landing story**: a 500vh track with a sticky stage. One canvas particle system (DPR ≤ 2, ≤ 1.5 on phones, 40 % of the particles under 640 px, paused off screen or when the tab is hidden) morphs through five shapes: scattered tasks → three counter bars → timeline with red overlap and budget spill → three orbiting agent clusters (red caught by the Devil's Advocate, returned green) → a halo around the phone. Counters count up; there's a chapter index 01–05 with the active label (buttons jump to a chapter), progress line and percentage, skip intro (focuses the outro), a scroll hint, and the phone lock-screen chapter with three notifications. A screen-reader copy of all chapters is included. Static stacked chapters with still illustrations for reduced motion and simple view, chosen in CSS from the boot-script attributes (no layout shift). An outro with the 5 % "TRIVEGA" watermark.
7. **How it works**: an xyflow pipeline on a scripted demo loop (pause button; the finished state when motion is reduced) with a text alternative, three agent cards, all 24 rule checks grouped with severity (a test keeps them in step with `CHECK_DEFS`), the model-role table and why the reviewer uses a different family, free data sources, honest notes, and links to the repo and prompt log.
8. **Accessibility pass**: completed high contrast. Ivory and ink both map to white, so ivory sheets and buttons now go black, and ink, saffron, active tab, checked radio and `aria-pressed` fills go yellow with black text. Tinted fills go black with a white border, the canvas is hidden, and focus is a 3 px yellow outline. Simple view: single column, no sticky panes, the Agent Room graph and budget donut replaced by their text versions. Narration moved to a page-level `aria-live` region, because on phones the Agent Room tab is `display:none` and was silent. Focus moves to the Agent Room heading on submit. Added a tab keyboard test (arrows and End) and a live-region test. The budget donut animation respects reduced motion.
9. **Mobile pass (360 and 375 px)**, checked in headless Chrome: landing (six scroll points), /plan (idle, then after a real run on every tab and the what-if panel), /how-it-works, and high contrast and simple view. Fixed: single-column grids now use `grid-cols-1`, because the implicit `auto` track let long content widen the page to 1009 px after a run; plan tabs are 44 px tall; story text clears the two-row phone header; the story's visual area clears the chapter index; skip intro moves bottom-right on phones. Final result: no horizontal overflow, and every touch target is ≥ 44 px except the 24 px checklist checkbox, which has its title as a clickable label (meets WCAG 2.2 target size).
- **Live hero flow checked end to end in headless Chrome** (real `/api/plan`, college-fest sample, 360/375 px): completed in 25–47 s, approved or approved with caveats, health 65–100 depending on the run.
- Tests: 38 web tests (components, lib/client, lib/i18n, lib/a11y) pass; whole-repo typecheck and lint on my paths are clean at 11:19.

## Phase 3a (feature freeze) — 2026-12-09
Hero demo (§1.1): landing → Plan an event → sample → Agent Room → 7 plan tabs → what-if 700 → language switch → PDF, CSV, ICS.
- 375 px, live API: **en** all steps pass (46 s run, approved v3, health 55→80, what-if 34 s, ICS 18 events, 493 KB PDF). **hi** all steps pass (53 s, approved v3, health 77→100).
- 375 px **te**, live API: **not verified**. The run failed with `llm_failed` because the Groq daily token quota is used up (see lib/agents/STATUS.md). The UI kept the draft and showed the translated alert with Try again.
- 1280 px, production build (mock API): en, hi and te all pass every step. Zero console errors or warnings. CSV and ICS download; PDF prints. Desktop against the live API was **not run** (quota). With the mock, the what-if plan does not contain 700, because the mock returns a fixed fixture.
- Fixed in 3a:
  - Translated: schedule spaces and timeline lanes, objection cards, check labels, Changes-tab path labels, what-if categories, Why labels, risk-matrix tooltips, checklist "After" dependencies.
  - Failed runs and re-plans: the error now shows in the reader's language, with a Try again button.
  - Removed unused i18n keys.
  - The SVG gradient id is now unique.
- Dead ends: no console.log, "coming soon" or TODO in my paths. Every button has an action; the only buttons without onClick are Radix triggers.
- Production build (`next build` of HEAD in a scratch copy, since the shared .next is in use by the dev server): compiles clean. /, /plan and /how-it-works log zero console errors and React warnings.
- Accessibility:
  - Probe of /, /how-it-works and /plan: no unlabelled buttons, links or inputs; no images without alt.
  - Contrast: agent colours on navy are 4.69–8.81. The -ink variants are 5.45–6.43 on paper and ivory, and 9.28–12.96 in high contrast. All pass AA.
  - The donut has a table. The risk matrix is a table. The flow diagram is aria-hidden and the agent list is its text version.
  - The keyboard flow was covered by the plan tests. A full keyboard-only walk of the hero was **not redone** in 3a.
- Hindi and Telugu wording review (step 5): **partial**. Error strings were added. Agent names are still transliterated in some story, how and what-if strings, and "health" reads as सेहत/ఆరోగ్యం. Both are left for a later pass.
- Live Hindi plan translation coverage (budget categories and checklist titles sometimes stay English): the capture was blocked by quota. Session C is asked to check that translations[hi] covers `budget.lines.*.category` and `checklist.*.title`.
- Other sessions: `lib/agents/nodes/workhorse.ts` (uncommitted) had a dev compile error ("type" modifier inside an import type). `lib/intel/index.ts:281` (uncommitted) fails the typecheck. Neither is in my paths, and I have not touched them.

### Definition of done (master §12)
1. Typecheck and tests: my paths are clean; vitest components, lib/client and lib/i18n give 39/39. The full `tsc` currently fails only in `lib/intel/index.ts` (another session, uncommitted).
2. P0 against real code: yes for en and hi at 375 px. te and desktop live are blocked by LLM quota; they pass on the production build with the mock.
3. STATUS current: yes (this section).
4. `git log --name-only` shows only my paths: yes.
5. check-branches, check-size, check-secrets: run at the end of 3a; all passed.

## Finishing partial features (2026-12-09)
Every "future work" note on /suite is now a working tool. The logic is pure code in `lib/client/suiteTools.ts` (15 tests) with no model calls.
- **Recent plans (P2)**: `lib/client/history.ts` keeps up to 6 finished plans in this browser (`tv-history`; a full localStorage is ignored, never an error). Each what-if version replaces the older one. The recorded demo plan is not saved. /plan lists them under the form; **Open** restores the plan as a finished run, so the tabs, exports and what-if work again; **Remove** deletes it. Strings are in en, hi and te.
- **05 Pareto comparison**: this plan against the saved plans on the five goals, with the Pareto front marked and the plan that beats each other plan named.
- **10 Quotation reader**: paste a quotation or WhatsApp message. It reads ₹/Rs/INR, k, lakh and /- amounts, works out per-plate × guests, and guesses the budget category. **Use this quote** fills the negotiator.
- **13 Companion reminders**: an .ics for one space's programme with a reminder N minutes before each item. Times are IST converted to UTC, and lines are folded at 75 octets. Venue navigation is still not modelled (the plan has no venue map).
- **15 Check-in desk**: paste a guest list to get stable 6-character codes (`TV-XXXXXX`) and a CSV. Check in by typing a code (a USB scanner types it) or with the camera through `BarcodeDetector` where the browser has it. Shows arrivals per minute and flags duplicates and unknown codes. The list never leaves the page.
- **18 Event DNA from history**: per guest spend, contingency and health by event type, the budget share of each category, and the objections the Devil's Advocate raised in two or more saved plans.
- **19 Vendor emails**: a quotation request built from the plan for each budget line. It opens in the organiser's own mail app (mailto) or can be copied. Nothing is sent or booked automatically.
- **23 Event day, planned vs actual**: type actual start times to see the drift per item, the number of late items, and the projected finish.
- **Hindi and Telugu**: agent names are now English everywhere (Mastermind, Workhorse, Devil's Advocate), and "health" is हेल्थ स्कोर / హెల్త్ స్కోర్ instead of सेहत / ఆరోగ్యం.
- Checked in headless Chrome against the dev server at 1280 and 375 px, with two saved plans seeded: the recent list opens a plan with all 7 tabs; the Pareto table, the quote (₹350 × 500 → ₹1,75,000, Catering), check-in rejects an unknown code, the lessons, mailto, and the timeline (+25 min → projected finish moves). No horizontal overflow and no console errors. Typecheck and lint are clean, and all 309 tests pass.

## Not done / next
- Lighthouse not measured. The landing page renders both story variants in the HTML (CSS picks one), which costs some DOM size.
- Hindi and Telugu `/api/parse` and voice dictation not tried on a real device (headless Chrome has no microphone).
- Dev-only note: `next dev` refuses its dev resources to `127.0.0.1` (the page never hydrates there); use `http://localhost:3000` for browser checks.

## API mismatches seen (phase 2, real API, handled in the UI)
- **Resolved at 11:21 (C's `runReplan` landed): replan now runs live.** It was: **/api/replan ignores the change (10:22).** Request: `POST /api/replan` with `{ plan: <fixture plan v2, guests 500>, change: { kind: "guests", value: 650 } }`. Response: 200, 60 valid NDJSON events, `run.started.data = { runId: "run_fixture_college_fest", mode: "replan" }`, `run.completed.data.plan.input.guests = 500`, `plan.version = 2`. Expected `guests = 650` and `version = 3`. `/api/health` says `mode: "live"` at the same time, so the replan looks like it is replaying the fixture. The UI shows whatever the stream returns, so the plan and diff render, just not for the new value. For session C.
- **Resolved at 11:21 (C's parser v1): the same sentence now fills every field with `missing: []`.** It was: **/api/parse extracts very little (10:28).** Request: `POST /api/parse` `{ text: "Farewell party for 120 students in our college auditorium on 20 December 2026, budget around 60 thousand rupees, evening 5 to 9, two wheelchair users", language: "en" }`. Response: 200 in 2.9 s, `{ input: { guests: 120 }, missing: ["eventType","date","startTime","endTime","budget","venueType"] }`. Expected at least date 2026-12-20, budget 60000, 17:00–21:00, indoor, wheelchairUsers 2. The shape is correct, so the UI fills what it gets, outlines it in green and lists the rest as "Still needed". For session C.
- **/api/replan ended in run.failed (11:21).** Same request (fixture plan, guests → 650): 63 events, then `run.failed { code: "llm_failed", message: "The AI models did not return a usable answer…", recoverable: true }`. Probably free-tier quota. The UI now restores the previous plan on any failed, cancelled or cut-off replan and shows "Re-plan failed: … Your current plan is unchanged." For session C.
- **Typecheck at 11:22**: `lib/agents/replay.ts` can't find `./recordings/hero.json` and `./recordings/workshop.json` (session C's folder, probably mid-commit). Not touched.

## Blocked
- none

## Contract requests
- none. (Translation keys: resolved. The UI reads session C`s convention, e.g. `budget.lines.<id>.category`; checked against a live `/api/translate` response with 212 Hindi keys.)

## Dependency requests
- none

## Known bugs / notes
- Visually checked in headless Chrome at 360/375 px (phase 2); desktop widths are only checked through jsdom and the dev server. Lighthouse not yet measured.
- Only one `next dev` can run per folder; this session tested against the dev server already running on :3000.
