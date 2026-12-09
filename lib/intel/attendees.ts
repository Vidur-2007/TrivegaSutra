/** Attendees and lessons: the plan-only concierge, the sentiment radar and Event DNA. */
import type { Plan } from "@/lib/contracts";
import { words } from "./shared";

// ───────────── 12. concierge (answers from plan data only) ─────────────

const CONCIERGE_FALLBACK = "I can only answer from this plan: try asking about a session, a space, food, water or contacts.";
const MAX_MATCHES = 3;

/** Answers a guest question using only the plan; never invents an answer. */
export function concierge(plan: Plan, question: string): string[] {
  const q = question.toLowerCase();
  const out: string[] = [];

  if (/water|drink/.test(q)) out.push(`Water is planned at ${plan.quantities.waterLitres.toLocaleString("en-IN")} L for the day (planning estimate).`);
  if (/lunch|food|eat|meal|snack/.test(q)) {
    for (const s of plan.schedule.filter((x) => x.kind === "meal" || x.kind === "break")) out.push(`${s.title}: ${s.start}–${s.end} at ${s.space}.`);
  }
  if (/lost|contact|help|who/.test(q)) out.push(`Contacts by role: ${[...new Set(plan.schedule.map((s) => s.ownerRole))].join(", ")}.`);

  // schedule items sharing the most words with the question
  const asked = new Set(words(q));
  plan.schedule
    .map((s) => ({ s, n: words(`${s.title} ${s.space}`).filter((w) => asked.has(w)).length }))
    .filter((h) => h.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, MAX_MATCHES)
    .forEach(({ s }) => out.push(`${s.title}: ${s.start}–${s.end} at ${s.space} (contact: ${s.ownerRole}).`));

  if (/next|now/.test(q)) {
    const first = [...plan.schedule].filter((s) => s.kind !== "setup").sort((a, b) => a.start.localeCompare(b.start))[0];
    if (first) out.push(`The programme starts with ${first.title} at ${first.start}.`);
  }
  return out.length ? [...new Set(out)] : [CONCIERGE_FALLBACK];
}

// ───────────── 14. sentiment radar ─────────────

const POSITIVE = /good|great|loved|love|nice|excellent|amazing|smooth|clean|tasty|fun|awesome|अच्छा|बढ़िया|బాగుంది/i;
const NEGATIVE = /bad|poor|late|delay|long|queue|line|cold|dirty|crowd|loud|noisy|hot|ran out|shortage|confus|rude|slow|broken|खराब|देर|బాగాలేదు|ఆలస్యం/i;
const TOPICS: [string, RegExp][] = [
  ["Food", /food|lunch|meal|snack|tea|catering|खाना|భోజనం/i],
  ["Queues and entry", /queue|line|entry|registration|wait|gate/i],
  ["Sound and stage", /sound|mic|stage|loud|audio/i],
  ["Seating and space", /seat|chair|crowd|space/i],
  ["Toilets and water", /toilet|washroom|water/i],
  ["Schedule", /late|delay|time|schedule|start/i],
];
/** A topic with at least this many complaints (and no more praise than complaints) raises an alert. */
const ALERT_COMPLAINTS = 2;

export function sentiment(text: string) {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const scored = lines.map((l) => ({
    text: l,
    polarity: (POSITIVE.test(l) ? 1 : 0) - (NEGATIVE.test(l) ? 1 : 0),
    topics: TOPICS.filter(([, re]) => re.test(l)).map(([t]) => t),
  }));
  const topics = TOPICS.map(([topic]) => {
    const rows = scored.filter((s) => s.topics.includes(topic));
    return {
      topic,
      mentions: rows.length,
      negative: rows.filter((r) => r.polarity < 0).length,
      positive: rows.filter((r) => r.polarity > 0).length,
    };
  }).filter((t) => t.mentions > 0);
  return {
    total: lines.length,
    positive: scored.filter((s) => s.polarity > 0).length,
    negative: scored.filter((s) => s.polarity < 0).length,
    topics,
    alerts: topics.filter((t) => t.negative >= ALERT_COMPLAINTS && t.negative >= t.positive).map((t) => `${t.topic}: ${t.negative} complaints`),
  };
}

// ───────────── 1. Event DNA (lessons from past events, pasted text) ─────────────

/** [pattern in the notes, the issue, the fix to carry into this plan] */
const LESSONS: [RegExp, string, string][] = [
  [/registration|check.?in|entry|queue/i, "Entry or registration delays", "Add check-in counters and stagger arrivals (see the check-in queue estimate)."],
  [/food (ran out|short)|shortage|ran out/i, "Food ran short", "Keep the wastage buffer at 10 % or more and confirm portions against the final RSVP count."],
  [/late start|started late|delay/i, "Late start", "Book setup to end at least 10 minutes before opening and confirm vendor arrival times."],
  [/rain|weather|heat|sun/i, "Weather disruption", "Use a mixed or indoor backup space and check the forecast in the plan's Risks tab."],
  [/over ?budget|overspen|extra cost/i, "Overspend", "Keep contingency at 8–10 % and check the Insights overspend probability before booking."],
  [/sound|mic|audio/i, "Sound problems", "Add a sound check task on the event day and a buffer before the first stage slot."],
  [/toilet|washroom|water/i, "Water or toilet complaints", "Check the water quantity and add a facilities task with an owner."],
];

export function eventDNA(text: string) {
  return LESSONS.filter(([re]) => re.test(text)).map(([, issue, fix]) => ({ issue, fix }));
}
