# 01 — Session A: Experience (web)

Read `specs/00_MASTER_SPEC.md` first. You own: `app/layout.tsx`, `app/globals.css`, `app/(site)/**`, `components/**`, `lib/i18n/**`, `lib/client/**`, `lib/a11y/**`, `public/**`. Nothing else.

Goal: the judges' whole experience. A cinematic landing story, then a calm, dense, trustworthy planning app where the three agents visibly work together. Trilingual and accessible from the first commit, not bolted on.

## 0. The participant's UI brief (verbatim — this is the bar)

> Build a modern, premium, fully responsive web application with stunning Motion UI, smooth animations, interactive elements, scroll-triggered effects, microinteractions, 3D effects, and seamless page transitions. Make the design visually impressive, futuristic, and professional, inspired by award-winning Awwwards websites. Use 100% free and open-source technologies like React, Tailwind CSS, Motion for React, and Three.js. Ensure excellent performance, beautiful UI/UX, and smooth animations across desktop and mobile. No paid APIs, premium libraries, subscriptions, or hidden costs.

Accessibility (§6) and performance (§8) are never traded away for effects: every effect has a reduced-motion and simple-view fallback.

## 0.1 Reference apps (study the pattern; never copy their content, artwork, names or code)

- VayuNetra (air quality, Hyderabad): warm paper palette, Fraunces serif + Manrope; one tall scroll track with a sticky stage driven by a single progress timeline; a three.js sensor in the hero; the cursor reveals a clear sky through the smog using a CSS radial `mask-image` that follows the pointer, and the live AQI number changes as it does; a day-to-night `clip-path` wipe; a phone mockup with alert notifications in English, Telugu and Hindi; a dark "sheet" with rounded top corners that slides up over the stage for the final call to action; a loader that spells the name in the serif.
- Akshi Rakshak (scam shield, https://akshi-rakshak.vercel.app): near-black `#05070B` with cyan brand and red danger glows; Instrument Serif + Inter Tight + Space Mono; a scroll-scrubbed canvas particle intro where message particles turn red as scams and then reform into a shield logo; "How Akshi decides" — a vertical pipeline panel (input → rules → model → link check → verdict) beside a glowing emblem; a 3D coverflow carousel of cards you can drag, flick or arrow through; app screens with one big input, small icon buttons for paste/upload/QR/voice, multilingual sample chips, a verdict with score and listed evidence; top bar with language switch, text-size toggle, simple "Normal view" toggle and an SOS button; honest "sample" labels.
- Sādhya Siddhi (student deadlines, https://vidur-2007.github.io/sadhya-siddhi): night navy with ivory, gold, teal and red tints; bilingual logotype (Devanagari + Latin); particles pouring through an hourglass that then split into deadline windows; chapter index 01–05 on the right with the active label; "Skip intro →"; a phone lock screen with "Approve / Edit" notifications ("You approve. It acts."); app with grouped sidebar, alert banner with one primary action, KPI tiles with big numbers and a "Why?" button, a countdown tile, a signature timeline visualisation, "Needs approval" vs "Automatic" action lists, and an honest "Prototype · demo data" badge.

What TRIVEGA SUTRA takes from them: the two-part structure (scroll story, then real app), one central visual that is the problem's own metaphor and morphs per chapter, short serif headlines with one italic accent word, big real numbers, the phone notification chapter, a visible pipeline that explains the AI (our Agent Room), "Why?" explanations, approve-style actions, language and accessibility controls in the top bar, and honest data labels.

## 1. Design system

- Base: night navy `#0E1424` background for the landing and Agent Room; warm ivory `#F5F2EA` paper surfaces for the plan view (the plan reads like a document). Ink `#121726`, muted `#5A6273`.
- Agent colours (used consistently in avatars, graph nodes, cards, timeline lanes):
  - Mastermind: indigo `#6E7BFF`
  - Workhorse: saffron `#F2A33A`
  - Devil's Advocate: crimson `#E5484D`
  - Approved / fixed: green `#2FB67C`
  Each colour is always paired with an icon and a text label (never colour alone). Check every pair for 4.5:1 contrast on its background; adjust shades if needed and record them in `lib/client/tokens.ts`.
- Type (via `next/font/google`, variables on `<html>`): Instrument Serif (display; italic for the one accent word), Inter Tight (UI, 15–16 px body, line-height 1.5), Space Mono (labels, IDs, counters, timer), Noto Sans Devanagari and Noto Sans Telugu (line-height 1.6), Atkinson Hyperlegible (easy-read option).
- Micro-labels: 11–12 px uppercase, letter-spacing 0.14em, muted.
- Surfaces: glass cards (white 6–8 % on navy, blur 16 px, 1 px border at 12 %, inset top highlight, faint SVG-noise texture); paper cards on ivory with 1 px `#E3DED2` border. Radii 12 / 18 / 24 / 999. Pill buttons 46 px tall, scale 1.03 hover, 0.97 press, coloured soft shadow.
- Easing everywhere `cubic-bezier(.16,1,.3,1)`. Reveal: fade up 24 px + blur 12 px → 0 over 0.9 s.
- Header: bilingual logotype "त्रिवेग सूत्र" (Noto Devanagari, saffron) + "TRIVEGA SUTRA" (Space Mono, tracked), as in Sādhya Siddhi.
- Big faint watermark wordmark "TRIVEGA" at 5 % opacity behind the final landing section.

## 2. Landing story (`app/(site)/page.tsx`)

A tall scroll track (about 500vh) with a sticky full-screen stage. Scroll progress (0–1) drives one timeline; every element's opacity/transform is a function of progress. Fixed chapter index 01–05 on the right edge with the active label; bottom progress line with percentage in Space Mono; "Skip intro →" top right; "Scroll to begin" hint.

Central visual: a 2D canvas particle system (one canvas, `requestAnimationFrame`, DPR capped at 2, pauses when hidden). Particles morph between target shapes sampled from SVG paths or text per chapter:

1. **"An event is a hundred small decisions."** Particles drift as scattered task dots (ivory), a few labelled chips float by: Stage · Catering · Permissions · Sound · Volunteers.
2. **"₹2,00,000. 500 guests. One day."** Dots gather into three stacked counters; big serif numbers count up.
3. **"One AI drafts fast. *It misses its own mistakes.*"** Dots form a timeline bar; red particles appear where two slots overlap and where the budget spills past a line.
4. **"Three minds in motion."** Particles split into three orbiting clusters in the agent colours: Mastermind splits a stream into steps, Workhorse builds blocks, Devil's Advocate's crimson sweep catches the red particles and sends them back; they return green.
5. **"One vision in perfection."** A phone mockup (lock screen: large serif time, date) with notifications sliding in: "Plan approved · 3 issues fixed · health 96", "Checklist: 14 tasks, first due Monday", "Rain likely after 4 pm · tent booked in plan". CTA "Plan an event" and "How it works".

Hero (progress 0) shows the tagline "Three minds in motion, *one vision in perfection.*" and the line "The Intelligence Behind Every Event."

Reduced motion or simple view: no scroll scrubbing; render the five chapters as static stacked sections with a static illustration each.

## 3. The app (`app/(site)/plan/page.tsx`)

Layout: desktop two columns (left: input and Agent Room; right: plan). Mobile: one column with a bottom tab bar Input / Agents / Plan. Top bar: logo, nav (Plan, How it works), language switcher EN / हि / తె, accessibility panel button, "Demo data where labelled" badge.

### 3.1 Input
- Form with labelled fields per master §8 `EventInput`. Event type as large selectable cards with icons. Budget input with live ₹ lakh formatting and "₹ per guest" hint. Date picker; time pickers; days. Optional section "More details" (city, venue type, preferences). "Accessibility needs" section always visible (wheelchair users stepper, toggles for hearing support, visual support, quiet room, notes).
- "Describe it instead" box: free text in any of the three languages + voice button (Web Speech API, `lang` from the current language; hidden when unsupported). Calls `/api/parse`, fills the form, highlights fields it filled and lists what is missing.
- Sample chips: "College fest · 500 · ₹2,00,000", "Workshop · 60 · ₹25,000", "Birthday · 30 · ₹15,000" (dates set relative to today).
- Client-side validation with friendly messages in the chosen language (past date, end before start, guests 0, budget 0).
- Primary button "Plan with three minds".

### 3.2 Agent Room (live)
- Three agent avatars (circle + icon + name + role line) across the top; the active one pulses.
- Agent graph (`@xyflow/react`): nodes Mastermind → Workhorse (sub-nodes per step: Schedule, Budget, Checklist, Risks) → Devil's Advocate → back-edge to Workhorse labelled with the round → Approved. Nodes light as events arrive; the back-edge animates a travelling dot on send-back.
- Conversation feed: each `agent.message` as a chat line with the agent's avatar; `tool.called`/`tool.result` as small mono chips ("schedule.place · 14 slots · 12 ms"); `retrieval.hits` as a chip with playbook names.
- Objection cards (crimson border, warning icon, severity label): title, evidence with the real numbers, affected items, suggested fix. When a matching `fix.applied` arrives, the card flips to green with "Fixed in round 2" and the change.
- Health score: big Space Mono number with a ring, animated between rounds (e.g. 61 → 96), with the check list (passed / failed) in a disclosure.
- Round counter "Round 2 of 3"; elapsed time; metrics strip at the end (LLM calls, tool calls, models used, fallbacks).
- Cancel button. Replay badge when the run is a recorded replay.
- `aria-live="polite"` region announcing short sentences: "Devil's Advocate found 3 problems. Workhorse is fixing them."

### 3.3 Plan view (tabs)
Status banner first: Approved (green) / Approved with caveats (amber) / Infeasible (crimson, with the options offered, e.g. "Reduce to 380 guests" or "Increase budget to ₹2,40,000", each a button that triggers a replan).

Tabs (keyboard-accessible Radix tabs, each with a text alternative):
- **Schedule:** vertical timeline per space (lanes), time ruler, blocks coloured by kind with icon + label, setup/teardown hatched; tap a block for details and "Why?". List view toggle for screen readers and small phones.
- **Budget:** donut (recharts) + table: category, amount, % of total, per guest, "Why?". Contingency highlighted. Total vs budget bar. Table is the accessible alternative.
- **Checklist:** grouped by due week (T-21, T-14, T-7, T-1, Event day), each task with owner role, priority, due date, dependency hint, checkbox. Progress bar. Filters by owner/priority. State saved in localStorage per plan id.
- **Risks:** risk matrix (severity × likelihood) + list with mitigation and source badge (Rule / AI review / Weather).
- **Quantities:** cards for food portions, water, chairs, tables, volunteers, first-aid kits, dustbins, accessible seats; each labelled "planning estimate" with the rule used.
- **Accessibility:** what the plan does for the stated needs (seats, tasks, budget lines), plus checks passed.
- **Changes:** version diff v1 → final: each change with before/after and the objection it resolved.

Actions: What-if panel (guests stepper, budget input, date, "A vendor cancels" with category select) → calls `/api/replan`, shows the Agent Room again in compact form, then the new diff. Export menu: PDF (print stylesheet: A4, ivory removed, black text, all tabs printed in order), CSV checklist (UTF-8 BOM), calendar `.ics`. Copy summary. Read aloud the current tab.

Plans and checklist state saved in localStorage (try/catch). "Recent plans" list (P2).

## 4. How it works (`app/(site)/how-it-works/page.tsx`)
Animated pipeline diagram of the graph (same visuals as the Agent Room graph), one short paragraph per agent, the rule checks list, the models used and why the reviewer is on a different model family, free data sources (Open-Meteo), honest notes (planning estimates, free tiers, replay fallback). Links to the GitHub repo and PROMPTS.md.

## 5. Languages (`lib/i18n`)
- `en.ts`, `hi.ts`, `te.ts` with identical typed keys (`satisfies Dictionary`); `I18nProvider`, `useT()`, `useLang()`. Switcher sets `document.documentElement.lang` and the font stack.
- All UI copy goes through `t()`, including aria-labels, validation messages, toasts and the landing story.
- Plan content comes translated from the server (`plan.translations[lang]` or the plan's own language). If a translation is missing, show English with a small "English" tag.
- Money: `Intl.NumberFormat('en-IN', currency INR, 0 decimals)`; dates: `Intl.DateTimeFormat(lang + '-IN')`.

## 6. Accessibility (`lib/a11y`, `components/a11y`)
Implement master spec §6 fully. Settings in a zustand store persisted to localStorage; applied as classes/data attributes on `<html>`: `data-text-size`, `data-contrast="high"`, `data-motion="reduced"`, `data-font="easy"`, `data-view="simple"`. High-contrast theme: pure black/white with yellow focus and links, no glass, no gradients. Simple view: hides canvas/3D, disables Lenis and motion, single column, list views for schedule and charts. Skip link "Skip to main content". Focus trapped in dialogs; Escape closes. Test the hero flow with keyboard only.

## 7. Data layer (`lib/client`)
- `api.ts`: `streamPlan(input, onEvent, signal)`, `streamReplan(req, onEvent, signal)` reading NDJSON from `fetch` with a `ReadableStream` reader and a line buffer; every line parsed with the contract's `StreamEvent` schema; `parse(text, lang)`; `health()`.
- `mock.ts`: replays `lib/contracts/fixtures.ts` events with 120–600 ms jitter. `NEXT_PUBLIC_USE_MOCKS=true` selects it.
- `runStore.ts` (zustand): events, derived agent states, graph nodes/edges, objections with status, health per round, current plan, versions, diff.
- Call `/api/health` on load without blocking.

## 8. Responsiveness and performance
Mobile first; test 360, 375, 414, 768, 1280. No horizontal scroll. Touch targets 44 px. Landing canvas: fewer particles on small screens (about 40 %), DPR ≤ 1.5 on mobile. Lazy-load the landing canvas and recharts/xyflow on the plan page. No layout shift. Lighthouse mobile: performance 85+, accessibility 95+ on `/` and `/plan`.

## 9. Tests
Vitest: NDJSON line parser (split chunks, partial lines), run store reducer (ordering, objection → fixed), i18n dictionaries have identical keys, money formatter (₹2,00,000), a11y store applies attributes. Testing Library: form validation messages, sample chip fills form, tabs keyboard navigation.

## 10. Definition of done (A)
Master §12, plus: hero demo (§1.1 of master) works against the real API in all three languages; accessibility panel options all work; production build has no console errors; Lighthouse targets met or the gap recorded in STATUS.md.
