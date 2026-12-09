import type { BudgetLine, Plan, ScheduleItem } from "@/lib/contracts";

// Pure helpers behind the Event Intelligence Suite tools that were "future work".
// No model calls and no network: everything comes from the plan or from what the organiser types.

// ───────────── Pareto comparison of several plans ─────────────

export type ScoredPlan = { id: string; scores: number[] };

/** For each plan: null if it is on the Pareto front, else the id of a plan that is at least as good on every goal and better on one. */
export function paretoFront(rows: ScoredPlan[]): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const a of rows) {
    const by = rows.find((b) => b.id !== a.id && b.scores.every((s, i) => s >= a.scores[i]) && b.scores.some((s, i) => s > a.scores[i]));
    out[a.id] = by ? by.id : null;
  }
  return out;
}

// ───────────── Event DNA from saved plans ─────────────

export type Lessons = {
  count: number;
  byType: { type: string; events: number; avgPerGuest: number; avgContingencyPct: number; avgHealth: number }[];
  recurring: { title: string; times: number }[];
  topShares: { category: string; avgPct: number }[];
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

/** Patterns across plans made on this device: spend per guest by event type, contingency, problems the reviewer keeps raising. */
export function learnFromHistory(plans: Plan[]): Lessons {
  const types = [...new Set(plans.map((p) => p.input.eventType))];
  const byType = types.map((type) => {
    const ps = plans.filter((p) => p.input.eventType === type);
    return {
      type,
      events: ps.length,
      avgPerGuest: Math.round(avg(ps.map((p) => p.budget.perGuest))),
      avgContingencyPct: Math.round(avg(ps.map((p) => (p.budget.total ? (p.budget.contingency / p.budget.total) * 100 : 0))) * 10) / 10,
      avgHealth: Math.round(avg(ps.map((p) => p.healthScore))),
    };
  });

  // an objection counts once per plan, however many rounds raised it
  const seen = new Map<string, number>();
  for (const p of plans) {
    const titles = new Set(p.reviews.flatMap((r) => r.objections.map((o) => o.title ?? o.checkId)));
    for (const t of titles) seen.set(t, (seen.get(t) ?? 0) + 1);
  }
  const recurring = [...seen].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([title, times]) => ({ title, times }));

  const shares = new Map<string, number[]>();
  for (const p of plans) {
    const total = p.budget.total || 1;
    for (const l of p.budget.lines) shares.set(l.category, [...(shares.get(l.category) ?? []), (l.amount / total) * 100]);
  }
  const topShares = [...shares]
    .map(([category, xs]) => ({ category, avgPct: Math.round((xs.reduce((s, x) => s + x, 0) / plans.length) * 10) / 10 }))
    .sort((a, b) => b.avgPct - a.avgPct)
    .slice(0, 4);

  return { count: plans.length, byType, recurring, topShares };
}

// ───────────── reading a pasted quotation ─────────────

export type QuoteRead = { amount: number | null; category: string | null; basis: string };

const UNIT: Record<string, number> = { k: 1_000, thousand: 1_000, l: 100_000, lac: 100_000, lakh: 100_000, lakhs: 100_000, lacs: 100_000, cr: 10_000_000, crore: 10_000_000 };
const CATEGORY_WORDS: [RegExp, string[]][] = [
  [/cater|food|lunch|dinner|breakfast|meal|plate|snack|buffet|khana|भोजन|खाना|భోజనం/i, ["catering", "food"]],
  [/decor|flower|stage design|backdrop|सजावट|అలంకరణ/i, ["decor", "decoration"]],
  [/sound|audio|\bdj\b|\bmic|speaker|light/i, ["sound", "audio", "av", "light"]],
  [/venue|hall|ground|auditorium|banquet/i, ["venue"]],
  [/print|banner|flex|badge|certificate/i, ["print", "marketing", "branding"]],
  [/photo|video|camera/i, ["photo", "media"]],
  [/transport|bus|cab|travel/i, ["transport", "travel"]],
  [/security|guard|bouncer/i, ["security"]],
];

/**
 * Reads the total from a pasted quotation or WhatsApp message: "₹350 per plate for 500 guests", "Rs. 1.2 lakh",
 * "Total: 95,000/-". A per-plate price with a guest count is multiplied out; otherwise the largest amount is the total.
 */
export function parseQuote(text: string, categories: string[]): QuoteRead {
  const t = text.replace(/\u20b9/g, " ₹ ");
  const re = /(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?|l|cr|crore)?\b\s*(\/-)?/gi;
  const amounts: { value: number; money: boolean; end: number }[] = [];
  for (const m of t.matchAll(re)) {
    const raw = Number(m[1].replace(/,/g, ""));
    if (!Number.isFinite(raw) || raw === 0) continue;
    const unit = m[2] ? UNIT[m[2].toLowerCase()] : 1;
    const money = /₹|rs|inr/i.test(m[0]) || !!m[2] || !!m[3];
    amounts.push({ value: Math.round(raw * unit), money, end: (m.index ?? 0) + m[0].length });
  }

  let category: string | null = null;
  for (const [re2, keys] of CATEGORY_WORDS) {
    if (!re2.test(text)) continue;
    category = categories.find((c) => keys.some((k) => c.toLowerCase().includes(k))) ?? null;
    if (category) break;
  }
  if (!category) category = categories.find((c) => text.toLowerCase().includes(c.toLowerCase())) ?? null;

  const per = t.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(?:\/-)?\s*(?:per|\/|a)\s*(?:plate|head|person|pax|guest)/i);
  const guests = t.match(/(?:for|x|×|\*)\s*(\d[\d,]*)\s*(?:guests|people|persons|pax|plates|heads)?/i);
  if (per && guests) {
    const unit = Number(per[1].replace(/,/g, ""));
    const n = Number(guests[1].replace(/,/g, ""));
    if (n > 0 && n !== unit) return { amount: unit * n, category, basis: `₹${unit} per plate × ${n}` };
  }
  const money = amounts.filter((a) => a.money);
  const pool = money.length ? money : amounts;
  if (!pool.length) return { amount: null, category, basis: "No amount found" };
  const best = pool.reduce((m, a) => (a.value > m.value ? a : m));
  return { amount: best.value, category, basis: money.length ? "Largest rupee amount in the message" : "Largest number in the message" };
}

// ───────────── calendar reminders for one space ─────────────

const pad = (n: number) => String(n).padStart(2, "0");
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** IST wall time on day `day` (1-based) → UTC stamp YYYYMMDDTHHMMSSZ. */
export function istToUtcStamp(date: string, day: number, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const ms = Date.UTC(y, m - 1, d + day - 1, hh, mm) - 330 * 60_000;
  const u = new Date(ms);
  return `${u.getUTCFullYear()}${pad(u.getUTCMonth() + 1)}${pad(u.getUTCDate())}T${pad(u.getUTCHours())}${pad(u.getUTCMinutes())}00Z`;
}

/** Folds a content line at 75 octets without splitting a character (RFC 5545 §3.1). */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    const limit = out.length ? 74 : 75;
    if (enc.encode(cur + ch).length > limit) {
      out.push(cur);
      cur = ch;
    } else cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** A personal calendar for one space's programme, each item with a reminder `remindMin` minutes before. */
export function companionIcs(plan: Plan, space: string, remindMin = 15, stamp = "20260101T000000Z"): string {
  const items = plan.schedule.filter((s) => s.space === space && s.kind !== "setup" && s.kind !== "teardown");
  const where = [plan.input.city, space].filter(Boolean).join(", ");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TrivegaSutra//Companion//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const s of items) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${plan.id}-${s.id}@trivega-sutra`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${istToUtcStamp(plan.input.date, s.day, s.start)}`,
      `DTEND:${istToUtcStamp(plan.input.date, s.day, s.end)}`,
      `SUMMARY:${icsText(s.title)}`,
      `LOCATION:${icsText(where)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${icsText(`${s.title} starts in ${remindMin} minutes`)}`,
      `TRIGGER:-PT${Math.max(0, Math.round(remindMin))}M`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

// ───────────── check-in desk ─────────────

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O, 1/I

/** A stable 6-character code per guest and plan (FNV-1a), easy to read aloud or type. */
export function checkinCode(planId: string, name: string): string {
  const fnv = (s: string) => {
    let h = 0x811c9dc5;
    for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
    return h;
  };
  const key = `${planId}|${name.trim().toLowerCase()}`;
  let code = "";
  for (let i = 0; i < 6; i++) code += ALPHABET[fnv(`${i}|${key}`) % 32];
  return `TV-${code}`;
}

export type Guest = { name: string; code: string };

/** One guest per non-empty line, duplicates removed; codes are stable for the plan. */
export function guestList(planId: string, text: string): Guest[] {
  const names = [...new Set(text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];
  return names.map((name) => ({ name, code: checkinCode(planId, name) }));
}

/** Normalises a typed or scanned code: "tv-ab12cd", "AB12CD" → "TV-AB12CD". */
export function normaliseCode(raw: string): string {
  const s = raw.trim().toUpperCase().replace(/\s+/g, "");
  const body = s.startsWith("TV-") ? s.slice(3) : s.startsWith("TV") ? s.slice(2) : s;
  return `TV-${body}`;
}

// ───────────── vendor email drafts ─────────────

/** A request-for-quotation email the organiser reviews and sends from their own mail app. */
export function vendorEmail(plan: Plan, line: BudgetLine): { subject: string; body: string; href: string } {
  const i = plan.input;
  const name = i.title?.trim() || i.eventType.replace(/_/g, " ");
  const subject = `Quotation request: ${line.category} for ${name} on ${i.date}`;
  const body = [
    "Hello,",
    "",
    `We are organising ${name} on ${i.date} (${i.startTime}–${i.endTime}${i.days > 1 ? `, ${i.days} days` : ""})${i.city ? ` in ${i.city}` : ""} for about ${i.guests} guests.`,
    `Could you share a quotation for ${line.category.toLowerCase()}? Our planned budget for this is about ₹${line.amount.toLocaleString("en-IN")}.`,
    "",
    "Please include what is covered, the advance and cancellation terms, and the time you need on the day for setup.",
    "",
    "Thank you.",
  ].join("\n");
  return { subject, body, href: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}

// ───────────── event-day timeline: planned vs actual ─────────────

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const fromMin = (n: number) => `${pad(Math.floor((((n % 1440) + 1440) % 1440) / 60))}:${pad((((n % 1440) + 1440) % 1440) % 60)}`;

export type DriftRow = { id: string; title: string; planned: string; actual: string | null; driftMin: number | null };

/** Compares actual start times with the plan for one day. Items not started yet inherit the last known drift. */
export function dayDrift(items: ScheduleItem[], actual: Record<string, string>) {
  const sorted = [...items].sort((a, b) => toMin(a.start) - toMin(b.start));
  let last = 0;
  const rows: DriftRow[] = sorted.map((s) => {
    const a = actual[s.id];
    const driftMin = a && /^\d{1,2}:\d{2}$/.test(a) ? toMin(a) - toMin(s.start) : null;
    if (driftMin !== null) last = driftMin;
    return { id: s.id, title: s.title, planned: s.start, actual: a || null, driftMin };
  });
  const known = rows.filter((r) => r.driftMin !== null).map((r) => r.driftMin!);
  const end = sorted.length ? Math.max(...sorted.map((s) => toMin(s.end))) : 0;
  return {
    rows,
    recorded: known.length,
    late: known.filter((d) => d > 5).length,
    maxLate: known.length ? Math.max(0, ...known) : 0,
    currentDrift: last,
    projectedEnd: sorted.length ? fromMin(end + Math.max(0, last)) : null,
    plannedEnd: sorted.length ? fromMin(end) : null,
  };
}
