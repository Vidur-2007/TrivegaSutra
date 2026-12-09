# Insights — STATUS (session B, extra task)

Updated 11:53 IST. Done; everything compiles and is tested.

## What works
- `lib/analytics/index.ts` (pure, no model calls; 7 tests in `lib/analytics/analytics.test.ts`):
  - `mulberry32(seed)` seeded PRNG, `triangular()`, `quantile()`.
  - `monteCarloBudget(plan, playbook, runs = 2000, seed)`: each category's per-guest cost is drawn from a triangular distribution over the playbook min / typical / max, then multiplied by attendees. Attendees use a 5–15 % no-show rate, labelled as an assumption because the playbooks have no no-show figure. Plan lines with no playbook band are fixed at the plan amount. Returns P10/P50/P90, the mean, P(cost > budget), P(cost > budget − contingency) and 20 histogram bins. The same seed always gives the same result.
  - `sensitivity(plan, playbook)`: one-at-a-time min→max swing per category with the others at typical, sorted for a tornado chart.
  - `planStats(plan, playbook)`:
    - budget concentration (Herfindahl index, top-3 share)
    - per-guest cost and where it sits in the playbook range
    - schedule use, idle gaps of 15 minutes or more, and the longest block
    - workload (weeks × owner roles)
    - critical path (from `computeDueDates`) and slack per task
    - risk scores (severity × likelihood) and the share mitigated
  - `runStats(plan, events, metrics)`: health per round, objections by round, category and source, fix rate, time per agent from `agent.started` timestamps, models, fallbacks.
- `/insights` (`app/(site)/insights/page.tsx`, `components/insights/`):
  - **Data source:** the plan, events and metrics of the latest run from `useRunStore` (in memory; the app saves only checklist ticks in localStorage). With no plan: an empty state with "Plan an event" and "View with sample plan", which uses the `lib/contracts` fixture run and is labelled "Sample".
  - **Panels:**
    - five KPI tiles, each with a "Why?" popover for its formula
    - a Monte Carlo histogram with budget and budget − contingency lines, P10/P50/P90 markers, and the overspend probability in words
    - a tornado chart
    - a concentration bar, the per-guest position bar and schedule use
    - a workload heat map, the critical path and slack
    - a risk matrix with scores
    - agent analytics (health trajectory, objections by round, category and source, time per agent, models, fallbacks)
    - a Methods accordion with the seed, the assumptions and "planning estimates, not quotes"
  - **Accessibility and languages:** a table behind every chart, an aria-live summary, status shown with text or icons, and en/hi/te strings in `components/insights/strings.ts`. Hindi and Telugu cover the titles and key sentences; the method paragraphs fall back to English.
  - Render test: `components/insights/Insights.test.tsx`.

## One wiring step for session A
- Add a nav link to `/insights` in the site header (label "Insights" / "अंतर्दृष्टि" / "అంతర్దృష్టులు").

## Known limits
- A plan reaches `/insights` only by client-side navigation in the same tab after a run, because plans are not persisted. A full page reload shows the empty state.
- Some secondary labels (gap table headers, the full method paragraphs) are English-only in hi/te.
