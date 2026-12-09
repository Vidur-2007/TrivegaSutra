/** Data Lab, group 5: attendee behaviour and engagement analytics (models 22–27). */
import type { Plan } from "@/lib/contracts";
import { clamp, fixed, mean, sigmoid, toMinutes } from "./util";

// ───────── 22. Engagement score (weighted, normalised) ─────────

/** Weight of each participation signal (assumption; sums to 1). */
export const ENGAGE_W = { sessions: 0.35, workshops: 0.25, polls: 0.15, feedback: 0.15, activities: 0.1 };
type Signal = keyof typeof ENGAGE_W;
export type EngagementRow = { name: string } & Record<Signal, number>;

/** Each signal is scaled by its maximum across rows, then weighted to a 0–100 score. */
export function engagement(rows: EngagementRow[]) {
  const signals = Object.keys(ENGAGE_W) as Signal[];
  const max = Object.fromEntries(signals.map((k) => [k, Math.max(1, ...rows.map((r) => r[k]))])) as Record<Signal, number>;
  const scored = rows.map((r) => ({
    name: r.name,
    score: Math.round(100 * signals.reduce((t, k) => t + ENGAGE_W[k] * (r[k] / max[k]), 0)),
  }));
  return { scored, overall: Math.round(mean(scored.map((s) => s.score))) };
}

// ───────── 23. Session drop-off (logistic heuristic on schedule features) ─────────

/** Log-odds of leaving early (assumption until real exit counts exist). */
const DROP = { intercept: -2.2, perMinuteOver45: 0.012, afterMeal: 0.5, nearEnd: 0.7 };

export function dropOff(plan: Plan) {
  const sessions = plan.schedule.filter((s) => s.kind === "activity" || s.kind === "ceremony");
  const meals = plan.schedule.filter((s) => s.kind === "meal");
  const dayEnd = Math.max(...plan.schedule.map((s) => toMinutes(s.end)));
  return sessions
    .map((s) => {
      const start = toMinutes(s.start);
      const end = toMinutes(s.end);
      const dur = end - start;
      const afterMeal = meals.some((m) => toMinutes(m.end) <= start && start - toMinutes(m.end) <= 30);
      const nearEnd = dayEnd - end <= 45;
      const z =
        DROP.intercept +
        DROP.perMinuteOver45 * Math.max(0, dur - 45) +
        (afterMeal ? DROP.afterMeal : 0) +
        (nearEnd ? DROP.nearEnd : 0);
      const reasons = [dur > 90 && "long", afterMeal && "right after a meal", nearEnd && "near the end"].filter(Boolean);
      return { title: s.title, start: s.start, dur, drop: Math.round(sigmoid(z) * 100), why: reasons.join(", ") || "none" };
    })
    .sort((a, b) => b.drop - a.drop);
}

// ───────── 24. Satisfaction (linear model, contributions shown) ─────────

/** Linear weights on a 1–5 scale; ratings are centred on 3 (assumption). */
export const SAT_W = { base: 3.6, sessionRating: 0.35, foodRating: 0.2, comfort: 0.15, queueMin: -0.025, delayMin: -0.015 };
export type SatisfactionInput = { sessionRating: number; foodRating: number; comfort: number; queueMin: number; delayMin: number };

export function satisfaction(x: SatisfactionInput) {
  const parts: [string, number][] = [
    ["Sessions", SAT_W.sessionRating * (x.sessionRating - 3)],
    ["Food", SAT_W.foodRating * (x.foodRating - 3)],
    ["Venue comfort", SAT_W.comfort * (x.comfort - 3)],
    ["Queues", SAT_W.queueMin * Math.max(0, x.queueMin - 5)], // the first 5 minutes are free
    ["Delays", SAT_W.delayMin * x.delayMin],
  ];
  const score = SAT_W.base + parts.reduce((t, [, v]) => t + v, 0);
  return { score: fixed(clamp(score, 1, 5), 1), parts: parts.map(([k, v]) => ({ k, v: fixed(v, 2) })) };
}

// ───────── 25 + 26. Feedback topics (term frequency) and sentiment trend ─────────

const STOP_WORDS = new Set(
  "the a an and or but was were is are to of in on at for it this that with very so too we i our my be had have not no".split(" "),
);
/** Latin, Devanagari and Telugu words of 3+ letters. */
const WORD = /[a-zऀ-౿]{3,}/g;
const TIME_PREFIX = /^\d{1,2}:\d{2}\s*/;

/** Words that appear in at least two feedback lines, most frequent first (document frequency). */
export function topics(text: string, k = 6) {
  const lines = text
    .split(/\n+/)
    .map((l) => l.toLowerCase().replace(TIME_PREFIX, ""))
    .filter(Boolean);
  const df = new Map<string, number>();
  for (const line of lines) {
    for (const w of new Set(line.match(WORD) ?? [])) {
      if (!STOP_WORDS.has(w)) df.set(w, (df.get(w) ?? 0) + 1);
    }
  }
  return [...df]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, k)
    .map(([topic, mentions]) => ({ topic, mentions, examples: lines.filter((l) => l.includes(topic)).slice(0, 2) }));
}

const POSITIVE = /good|great|love|nice|excellent|amazing|smooth|clean|tasty|fun|awesome|helpful|fast/i;
const NEGATIVE = /bad|poor|late|delay|long|queue|cold|dirty|crowd|loud|noisy|hot|ran out|short|confus|rude|slow|broken|worst/i;

/** Mean polarity (−1…1) per hour of "HH:MM text" lines; a drop of 0.5 or more is a dip. */
export function sentimentTrend(text: string) {
  const points = text
    .split(/\n+/)
    .map((l) => l.match(/^(\d{1,2}:\d{2})\s+(.*)$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ time: m[1], polarity: (POSITIVE.test(m[2]) ? 1 : 0) - (NEGATIVE.test(m[2]) ? 1 : 0) }))
    .sort((a, b) => toMinutes(a.time) - toMinutes(b.time));
  const byHour = new Map<string, number[]>();
  for (const p of points) {
    const hour = `${p.time.padStart(5, "0").slice(0, 2)}:00`;
    byHour.set(hour, [...(byHour.get(hour) ?? []), p.polarity]);
  }
  const series = [...byHour].map(([hour, v]) => ({ hour, score: fixed(mean(v), 2), n: v.length }));
  const dips = series.filter((s, i) => i > 0 && s.score - series[i - 1].score <= -0.5).map((s) => s.hour);
  return { series, dips };
}

// ───────── 27. Journey clustering (k-means, deterministic init) ─────────

export const JOURNEY_DIMS = ["Workshops", "Talks", "Competitions", "Performances", "Food stalls"] as const;

const squaredDistance = (a: number[], b: number[]) => a.reduce((t, x, j) => t + (x - b[j]) ** 2, 0);
const nearest = (p: number[], centroids: number[][]) =>
  centroids.map((c) => squaredDistance(c, p)).reduce((best, d, i, all) => (d < all[best] ? i : best), 0);

/** Lloyd's k-means with evenly spaced initial centroids, so the result is repeatable. */
export function kmeans(points: number[][], k = 3, iterations = 25) {
  if (!points.length) return { labels: [], centroids: [], names: [], sizes: [] };
  const clusters = Math.min(k, points.length);
  let centroids = Array.from({ length: clusters }, (_, i) => points[Math.floor((i * points.length) / clusters)].slice());
  let labels: number[] = [];
  for (let it = 0; it < iterations; it++) {
    labels = points.map((p) => nearest(p, centroids));
    centroids = centroids.map((c, ci) => {
      const members = points.filter((_, i) => labels[i] === ci);
      return members.length ? c.map((_, j) => mean(members.map((m) => m[j]))) : c;
    });
  }
  return {
    labels,
    centroids: centroids.map((c) => c.map((x) => fixed(x, 1))),
    names: centroids.map((c) => `${JOURNEY_DIMS[c.indexOf(Math.max(...c))]}-focused`),
    sizes: centroids.map((_, i) => labels.filter((l) => l === i).length),
  };
}
