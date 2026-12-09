/** Data Lab, group 4: vendor and logistics intelligence (models 17–21). */
import type { Plan } from "@/lib/contracts";
import { mulberry32, quantile, triangular } from "@/lib/analytics";
import { Z80_WIDTH, clamp, fixed, toMinutes, type Range } from "./util";

// ───────── 17. Vendor reliability (Beta-Binomial posterior) ─────────

export type VendorHist = { name: string; jobs: number; late: number; cancelled: number; avgRating: number; replyHours: number };

/**
 * Posterior means with weak priors: P(late) ~ Beta(1, 1), P(cancel) ~ Beta(0.5, 4.5).
 * Short histories are pulled toward the prior, so 4 perfect jobs count for less than 20 good ones.
 */
export function reliability(vendors: VendorHist[]) {
  return vendors
    .map((v) => {
      const pLate = (v.late + 1) / (v.jobs + 2);
      const pCancel = (v.cancelled + 0.5) / (v.jobs + 5);
      const slowReply = v.replyHours > 24 ? 0.9 : 1;
      const raw = 100 * (1 - pLate) * (1 - pCancel * 3) * clamp(v.avgRating / 5, 0, 1) * slowReply;
      return {
        ...v,
        pLate: fixed(pLate, 2),
        pCancel: fixed(pCancel, 2),
        score: clamp(Math.round(raw), 0, 100),
        confidence: v.jobs >= 10 ? "good" : v.jobs >= 3 ? "some" : "little history",
      };
    })
    .sort((a, b) => b.score - a.score);
}

// ───────── 18. Delivery delay (empirical quantiles) ─────────

/** Defaults when there is no delivery history (days). */
const DEFAULT_P50 = 1;
const DEFAULT_P90 = 3;

export function deliveryDelay(pastDelaysDays: number[], neededBy: string) {
  const sorted = [...pastDelaysDays].sort((a, b) => a - b);
  const p50 = sorted.length ? quantile(sorted, 0.5) : DEFAULT_P50;
  const p90 = sorted.length ? quantile(sorted, 0.9) : DEFAULT_P90;
  const orderBy = new Date(`${neededBy}T00:00:00Z`);
  orderBy.setUTCDate(orderBy.getUTCDate() - Math.ceil(p90));
  return {
    p50: fixed(p50, 1),
    p90: fixed(p90, 1),
    onTimeIfPromisedOnDay: sorted.length ? fixed(sorted.filter((x) => x <= 0).length / sorted.length, 2) : null,
    orderDeliveryBy: orderBy.toISOString().slice(0, 10),
  };
}

// ───────── 19 + 20. Inventory and food (newsvendor with safety stock) ─────────

/** One-sided z-scores for common service levels. */
const SERVICE_Z = { 0.9: 1.28, 0.95: 1.645, 0.99: 2.33 } as const;

export function inventory(plan: Plan, att: Range, service: keyof typeof SERVICE_Z = 0.95) {
  const q = plan.quantities;
  const guests = plan.input.guests;
  const sigma = (att.high - att.low) / Z80_WIDTH;
  const items: [string, number][] = [
    ["Food portions", q.foodPortions],
    ["Water (litres)", q.waterLitres],
    ["Chairs", q.chairs],
    ["Badges / wristbands", guests],
    ["Certificates", guests],
  ];
  return items.map(([name, planned]) => ({
    name,
    planned,
    recommended: Math.ceil((planned / guests) * (att.expected + SERVICE_Z[service] * sigma)),
  }));
}

/** Standard normal draw (Box–Muller) from two uniforms. */
function normal(u: number, v: number): number {
  return Math.sqrt(-2 * Math.log(Math.max(u, 1e-9))) * Math.cos(2 * Math.PI * v);
}

export function foodWaste(portions: number, att: Range, perHead: number, bufferPct: number, runs = 2000) {
  const rnd = mulberry32(11);
  const sigma = (att.high - att.low) / Z80_WIDTH;
  let waste = 0;
  let short = 0;
  for (let i = 0; i < runs; i++) {
    const turnout = att.expected + sigma * normal(rnd(), rnd());
    const eaten = turnout * perHead * triangular(rnd(), 0.85, 1, 1.1);
    waste += Math.max(0, portions - eaten);
    if (eaten > portions) short++;
  }
  return {
    expectedWaste: Math.round(waste / runs),
    pShort: fixed(short / runs, 2),
    recommended: Math.ceil(att.expected * perHead * (1 + bufferPct / 100)),
  };
}

// ───────── 21. Volunteer allocation (greedy, no overlaps, balanced) ─────────

export type Volunteer = { name: string; skills: string[]; from: string; to: string };

/**
 * Fill each day-1 shift in time order with up to `perShift` free volunteers: skill match first,
 * then whoever has worked least. A volunteer is never booked on two overlapping shifts.
 */
export function allocate(plan: Plan, volunteers: Volunteer[], perShift = 2) {
  const shifts = plan.schedule.filter((s) => s.day === 1 && s.kind !== "break");
  const minutesWorked = new Map(volunteers.map((v) => [v.name, 0]));
  const booked = new Map<string, [number, number][]>(volunteers.map((v) => [v.name, []]));

  const out = shifts.map((s) => {
    const start = toMinutes(s.start);
    const end = toMinutes(s.end);
    const role = s.ownerRole.toLowerCase();
    const skilled = (v: Volunteer) => v.skills.some((k) => role.includes(k.toLowerCase()) || s.kind === k);
    const free = (v: Volunteer) => !(booked.get(v.name) ?? []).some(([a, b]) => a < end && start < b);
    const worked = (v: Volunteer) => minutesWorked.get(v.name) ?? 0;

    const picked = volunteers
      .filter((v) => toMinutes(v.from) <= start && end <= toMinutes(v.to) && free(v))
      .sort((x, y) => Number(skilled(y)) - Number(skilled(x)) || worked(x) - worked(y))
      .slice(0, perShift);
    for (const v of picked) {
      booked.get(v.name)?.push([start, end]);
      minutesWorked.set(v.name, worked(v) + (end - start));
    }
    return { shift: `${s.start} ${s.title}`, space: s.space, people: picked.map((v) => v.name), short: perShift - picked.length };
  });

  return {
    out,
    hours: [...minutesWorked].map(([name, minutes]) => ({ name, hours: fixed(minutes / 60, 1) })),
    understaffed: out.filter((o) => o.short > 0).map((o) => o.space),
  };
}
