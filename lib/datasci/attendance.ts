/** Data Lab, group 1: attendance and demand forecasting (models 1–5). */
import type { EventType, Plan } from "@/lib/contracts";
import { Z80, fixed, mean, sigmoid, stdDev, toMinutes, type Range } from "./util";

// ───────── 1. Attendance prediction (binomial + history variance) ─────────

/** Assumed no-show rate per event type, used when there is no history. */
export const NO_SHOW_PRIOR: Record<EventType, number> = {
  college_fest: 0.25,
  workshop: 0.2,
  birthday: 0.08,
  conference: 0.3,
  wedding: 0.1,
  corporate: 0.15,
  custom: 0.15,
};

export type AttendanceForecast = Range & { noShowRate: number; basis: string };

/**
 * Expected attendance with an 80 % range. Variance = binomial no-show noise plus the spread of
 * past no-show rates (or 35 % of the prior when there is no history).
 */
export function attendance(registered: number, history: number[], type: EventType): AttendanceForecast {
  const past = history.filter((x) => x >= 0 && x < 1);
  const p = past.length ? mean(past) : NO_SHOW_PRIOR[type];
  const rateVariance = past.length > 1 ? stdDev(past) ** 2 : (p * 0.35) ** 2;
  const expected = registered * (1 - p);
  const sigma = Math.sqrt(registered * p * (1 - p) + registered ** 2 * rateVariance);
  return {
    expected: Math.round(expected),
    low: Math.round(Math.max(0, expected - Z80 * sigma)),
    high: Math.round(Math.min(registered, expected + Z80 * sigma)),
    noShowRate: p,
    basis: past.length ? `${past.length} past events` : "assumed prior for this event type",
  };
}

// ───────── 2. Registration velocity (moving average, regression, change points) ─────────

export type Velocity = {
  total: number;
  perDay: number;
  trend: "rising" | "slowing" | "steady";
  daysToCap: number;
  changes: { day: number; kind: "spike" | "slowdown" }[];
  ranked: [string, number][];
  promote: boolean;
};

/** Least-squares slope of `ys` against 0, 1, 2, … */
function slopeOf(ys: number[]): number {
  const xs = ys.map((_, i) => i);
  const mx = mean(xs);
  const my = mean(ys);
  const num = xs.reduce((s, x, i) => s + (x - mx) * (ys[i] - my), 0);
  const den = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  return num / (den || 1);
}

export function velocity(daily: number[], capacity: number, channels: Record<string, number> = {}): Velocity {
  const total = daily.reduce((s, x) => s + x, 0);
  const lastThree = daily.slice(-3);
  const rate = Math.max(mean(lastThree), 0.01);
  const slope = slopeOf(daily.slice(-7));
  const daysToCap = total >= capacity ? 0 : Math.ceil((capacity - total) / rate);

  const m = mean(daily);
  const s = stdDev(daily);
  const changes = daily
    .map((x, i) => ({ day: i + 1, z: s ? (x - m) / s : 0 }))
    .filter((c) => Math.abs(c.z) >= 1.8)
    .map((c) => ({ day: c.day, kind: c.z > 0 ? ("spike" as const) : ("slowdown" as const) }));

  return {
    total,
    perDay: fixed(rate, 1),
    trend: slope > 0.3 ? "rising" : slope < -0.3 ? "slowing" : "steady",
    daysToCap,
    changes,
    ranked: Object.entries(channels).sort((a, b) => b[1] - a[1]),
    promote: slope < -0.3 || daysToCap > 21,
  };
}

// ───────── 3. No-show risk by segment (aggregate only, logistic) ─────────

export type Segment = { label: string; registered: number; paid: boolean; reminded: boolean; daysAhead: number };

/** Log-odds coefficients (assumptions, labelled in the UI). */
export const NO_SHOW_COEF = { intercept: -1.2, unpaid: 0.9, noReminder: 0.5, perWeekAhead: 0.15 };

/** Expected no-shows per segment. Used only for totals: no individual is scored or excluded. */
export function noShowRisk(segments: Segment[]) {
  const rows = segments.map((s) => {
    const z =
      NO_SHOW_COEF.intercept +
      (s.paid ? 0 : NO_SHOW_COEF.unpaid) +
      (s.reminded ? 0 : NO_SHOW_COEF.noReminder) +
      NO_SHOW_COEF.perWeekAhead * (s.daysAhead / 7);
    const p = sigmoid(z);
    return { ...s, p: fixed(p, 2), expectedNoShows: Math.round(s.registered * p) };
  });
  const noShows = rows.reduce((t, r) => t + r.expectedNoShows, 0);
  const registered = segments.reduce((t, s) => t + s.registered, 0);
  return { rows, noShows, waitlistOffers: Math.round(noShows * 0.8), cateringFor: registered - noShows };
}

// ───────── 4. Session demand (share of crowd across parallel sessions) ─────────

/** Share of attendees assumed to be in some session at any moment. */
const IN_SESSION_SHARE = 0.9;

function sessionAdvice(demand: number, cap: number, parallel: number): string {
  if (demand > cap) return parallel > 1 ? "Repeat the session or move it to a bigger room" : "Move to a bigger room or add an overflow screen";
  if (demand < cap * 0.3) return "Room will feel empty; use a smaller space";
  return "Fits";
}

export function sessionDemand(plan: Plan, attendees: number, interest: Record<string, number>, roomCap: Record<string, number>) {
  const sessions = plan.schedule.filter((s) => s.kind === "activity" || s.kind === "ceremony");
  const weight = (id: string) => interest[id] ?? 1;
  return sessions.map((a) => {
    const parallel = sessions.filter(
      (b) => b.day === a.day && toMinutes(b.start) < toMinutes(a.end) && toMinutes(a.start) < toMinutes(b.end),
    );
    const share = weight(a.id) / parallel.reduce((t, b) => t + weight(b.id), 0);
    const demand = Math.round(attendees * share * IN_SESSION_SHARE);
    const cap = roomCap[a.space] ?? plan.input.venueCapacity ?? plan.input.guests;
    return {
      id: a.id,
      title: a.title,
      space: a.space,
      parallel: parallel.length,
      demand,
      cap,
      over: demand > cap,
      advice: sessionAdvice(demand, cap, parallel.length),
    };
  });
}

// ───────── 5. Walk-ins ─────────

/** Walk-in share of registrations per event type, [low, high] (assumption). */
export const WALK_IN_RATE: Record<EventType, [number, number]> = {
  college_fest: [0.15, 0.35],
  workshop: [0, 0.05],
  birthday: [0, 0.05],
  conference: [0.03, 0.1],
  wedding: [0.05, 0.15],
  corporate: [0, 0.03],
  custom: [0.05, 0.15],
};

export function walkIns(type: EventType, registered: number, publicPromo: boolean, openEntry: boolean) {
  const [lo, hi] = WALK_IN_RATE[type];
  const factor = (publicPromo ? 1.4 : 1) * (openEntry ? 1.5 : 0.6);
  return {
    low: Math.round(registered * lo * factor),
    high: Math.round(registered * hi * factor),
    mid: Math.round(registered * ((lo + hi) / 2) * factor),
  };
}
