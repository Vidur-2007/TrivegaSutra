/** Data Lab, group 2: crowd, queue and venue analytics (models 6–10). */
import type { Plan } from "@/lib/contracts";
import { fixed, mean, toClock, toMinutes } from "./util";

// ───────── 6. Queue wait (M/M/c, Erlang C) ─────────

export type ErlangC = { pWait: number; waitMin: number; rho: number };

/**
 * M/M/c queue: `lambda` arrivals per minute, `mu` services per minute per server, `c` servers.
 * Returns the chance of waiting and the mean wait; an unstable queue (ρ ≥ 1) waits forever.
 */
export function erlangC(lambda: number, mu: number, c: number): ErlangC {
  const a = lambda / mu;
  const rho = a / c;
  if (rho >= 1) return { pWait: 1, waitMin: Infinity, rho };
  let sum = 0;
  let term = 1; // a^k / k!
  for (let k = 0; k < c; k++) {
    if (k > 0) term *= a / k;
    sum += term;
  }
  const last = (term * (a / c)) / (1 - rho); // a^c / (c! (1 − ρ))
  const pWait = last / (sum + last);
  return { pWait, waitMin: pWait / (c * mu - lambda), rho };
}

/** Upper bound when searching for enough counters. */
const MAX_SERVERS = 200;

export function queue(arrivalsPerMin: number, serviceMin: number, servers: number, targetMin: number) {
  const mu = 1 / serviceMin;
  const now = erlangC(arrivalsPerMin, mu, servers);
  let needed = Math.max(1, Math.ceil(arrivalsPerMin * serviceMin));
  while (erlangC(arrivalsPerMin, mu, needed).waitMin > targetMin && needed < MAX_SERVERS) needed++;
  const stable = Number.isFinite(now.waitMin);
  return {
    waitMin: stable ? fixed(now.waitMin, 1) : null,
    queueLen: stable ? Math.round(now.waitMin * arrivalsPerMin) : null,
    utilisation: fixed(Math.min(now.rho, 1), 2),
    serversNeeded: needed,
  };
}

// ───────── 7 + 8. Crowd density and venue utilisation (zone × time grid) ─────────

export type ZoneUse = { zone: string; avg: number; peak: number; idle: number; peakAt: string };

/**
 * Occupancy of each zone (space) in `step`-minute slots on day 1, as a share of its capacity.
 * Attendees split evenly across whatever is running; setup and teardown draw no crowd.
 */
export function densityGrid(plan: Plan, attendees: number, cap: Record<string, number>, step = 30) {
  const day = plan.schedule.filter((s) => s.day === 1);
  const zones = [...new Set(day.map((s) => s.space))];
  const t0 = Math.min(...day.map((s) => toMinutes(s.start)));
  const t1 = Math.max(...day.map((s) => toMinutes(s.end)));
  const slots: number[] = [];
  for (let t = t0; t < t1; t += step) slots.push(t);
  const capacityOf = (zone: string) => cap[zone] ?? plan.input.venueCapacity ?? plan.input.guests;

  const cells = zones.map((zone) =>
    slots.map((t) => {
      const running = day.filter(
        (s) => toMinutes(s.start) <= t && t < toMinutes(s.end) && s.kind !== "setup" && s.kind !== "teardown",
      );
      const here = running.filter((s) => s.space === zone).length;
      return running.length ? (attendees * here) / running.length / capacityOf(zone) : 0;
    }),
  );

  const util: ZoneUse[] = zones.map((zone, i) => {
    const row = cells[i];
    const used = row.filter((x) => x > 0);
    const peak = Math.max(...row);
    return {
      zone,
      avg: Math.round(mean(used) * 100),
      peak: Math.round(Math.max(0, peak) * 100),
      idle: Math.round((1 - used.length / row.length) * 100),
      peakAt: toClock(slots[row.indexOf(peak)]),
    };
  });

  const msg = [
    ...util.filter((u) => u.peak >= 90).map((u) => `${u.zone} reaches ${u.peak}% of capacity at ${u.peakAt}`),
    ...util.filter((u) => u.peak > 0 && u.avg < 50).map((u) => `${u.zone} is under-used (${u.avg}% average when in use)`),
  ];
  return { zones, slots: slots.map(toClock), cells, util, msg };
}

// ───────── 9. Crowd movement (Markov chain) ─────────

export const MOVE_STATES = ["Session", "Food", "Networking", "Exit"] as const;

/** Transition odds per 30-minute step; rows = from, columns = to (assumption). Exit absorbs. */
export const MOVE_MATRIX = [
  [0.35, 0.35, 0.2, 0.1],
  [0.4, 0.15, 0.35, 0.1],
  [0.45, 0.2, 0.25, 0.1],
  [0, 0, 0, 1],
];

/** Head counts per state after 0…steps transitions, starting with everyone in state `from`. */
export function movement(crowd: number, from: number, steps: number, matrix = MOVE_MATRIX): number[][] {
  let v = MOVE_STATES.map((_, i) => (i === from ? crowd : 0));
  const out = [v];
  for (let s = 0; s < steps; s++) {
    const prev = v;
    v = MOVE_STATES.map((_, j) => prev.reduce((t, x, i) => t + x * matrix[i][j], 0));
    out.push(v);
  }
  return out.map((row) => row.map(Math.round));
}

// ───────── 10. Gate load (triangular arrivals, fluid queue) ─────────

/** Share of attendees leaving in the 15 minutes after the end. */
const EXIT_SHARE = 0.7;
const EXIT_WINDOW_MIN = 15;

/** Cumulative share of a triangular arrival curve peaking at `peakAt` (0–1) of the window. */
function arrivedBy(x: number, peakAt: number): number {
  return x <= peakAt ? (x * x) / peakAt : 1 - (1 - x) ** 2 / (1 - peakAt);
}

export function gateLoad(attendees: number, windowMin: number, gates: number, perGatePerMin: number, peakAt = 0.6) {
  const arrivals: number[] = [];
  for (let t = 0; t < windowMin; t++) {
    arrivals.push(attendees * (arrivedBy((t + 1) / windowMin, peakAt) - arrivedBy(t / windowMin, peakAt)));
  }
  const throughput = gates * perGatePerMin;
  let waiting = 0;
  let maxQueue = 0;
  let maxAt = 0;
  arrivals.forEach((a, t) => {
    waiting = Math.max(0, waiting + a - throughput);
    if (waiting > maxQueue) {
      maxQueue = waiting;
      maxAt = t;
    }
  });
  const peakRate = Math.max(...arrivals);
  return {
    peakPerMin: Math.round(peakRate),
    maxQueue: Math.round(maxQueue),
    maxQueueAtMin: maxAt,
    worstWaitMin: fixed(maxQueue / throughput, 1),
    gatesNeeded: Math.ceil(peakRate / perGatePerMin),
    exitRushPerMin: Math.round((attendees * EXIT_SHARE) / EXIT_WINDOW_MIN),
  };
}
