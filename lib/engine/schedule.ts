/**
 * Schedule placement (spec 02 §2.3). Used by the Workhorse to repair schedule objections.
 * Per day and per space: fixed items stay where they are; other items keep their intended start
 * when it is free, otherwise they move to the next free slot after a buffer. If a space overflows
 * the event window it is packed tightly, then flexible durations shrink (minimum 5 min).
 * Setup goes before the opening on day 1, teardown after the last item on the last day, and long
 * days get a meal or break at least every `mealEveryHours`.
 */
import type { PlaceSchedule, ScheduleItem, ScheduleRules } from "@/lib/contracts";
import { fromMin, toMin } from "./util";

type Slot = ScheduleItem & { s: number; e: number; order: number };

const MIN_DUR = 5;
const LAST = 23 * 60 + 59;

export const placeSchedule: PlaceSchedule = (input, items, rawRules) => {
  const rules: Required<ScheduleRules> = {
    setupMinutes: rawRules.setupMinutes ?? 60,
    teardownMinutes: rawRules.teardownMinutes ?? 45,
    bufferMinutes: rawRules.bufferMinutes ?? 10,
    mealEveryHours: rawRules.mealEveryHours ?? 4,
  };
  const ws = toMin(input.startTime);
  const we = toMin(input.endTime) > ws ? toMin(input.endTime) : LAST;

  let slots: Slot[] = items.map((it, order) => {
    const s = toMin(it.start);
    const e = toMin(it.end);
    return { ...it, day: Math.min(Math.max(1, it.day), input.days), s, e: e > s ? e : s + 30, order };
  });

  const out: Slot[] = [];
  for (let day = 1; day <= input.days; day++) {
    let dayItems = slots.filter((x) => x.day === day);
    const main = mainSpace(dayItems) ?? mainSpace(slots) ?? "Main venue";
    dayItems = ensureBreaks(dayItems, rules, ws, we, main, day);
    const core = dayItems.filter((x) => x.kind !== "setup" && x.kind !== "teardown");
    const placed = groupBy(core, (x) => norm(x.space)).flatMap((g) => placeSpace(g, rules.bufferMinutes, ws, we));
    out.push(...placed, ...placeSetup(dayItems, placed, rules, day, main), ...placeTeardown(dayItems, placed, rules, day, input.days, main));
  }
  slots = out;

  return slots
    .sort((a, b) => a.day - b.day || a.s - b.s || a.order - b.order)
    .map(({ s, e, order: _order, ...rest }) => ({ ...rest, start: fromMin(s), end: fromMin(e) }));
};

function norm(s: string) {
  return s.trim().toLowerCase();
}

function groupBy<T>(xs: T[], key: (x: T) => string): T[][] {
  const m = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x);
    const g = m.get(k);
    if (g) g.push(x);
    else m.set(k, [x]);
  }
  return [...m.values()];
}

/** The space with the most activity minutes. */
function mainSpace(xs: Slot[]): string | undefined {
  const mins = new Map<string, { name: string; m: number }>();
  for (const x of xs) {
    if (x.kind === "setup" || x.kind === "teardown") continue;
    const k = norm(x.space);
    const cur = mins.get(k) ?? { name: x.space, m: 0 };
    cur.m += x.e - x.s;
    mins.set(k, cur);
  }
  return [...mins.values()].sort((a, b) => b.m - a.m)[0]?.name;
}

const byIntent = (a: Slot, b: Slot) => a.s - b.s || rank(a) - rank(b) || a.order - b.order;
/** at the same intended start, breaks and meals go first so they push activities, not the other way */
const rank = (x: Slot) => (x.kind === "meal" || x.kind === "break" ? 0 : 1);

/** Place one space's items for one day. */
function placeSpace(group: Slot[], buffer: number, ws: number, we: number): Slot[] {
  const fixed = group.filter((x) => x.fixed).map((x) => ({ ...x }));
  const flex = group.filter((x) => !x.fixed).sort(byIntent);

  const attempt = (respectIntent: boolean, scale: number): { placed: Slot[]; overflow: boolean } => {
    const placed: Slot[] = [];
    let cursor = ws;
    for (const x of flex) {
      let dur = Math.max(MIN_DUR, Math.floor((x.e - x.s) * scale + 1e-9));
      let s = Math.max(cursor, respectIntent ? Math.max(ws, x.s) : cursor);
      // a fixed item in the way: shrink to end before it if at least half the item still fits,
      // otherwise step past it (keeping a buffer on both sides)
      for (let guard = 0; guard < fixed.length + 1; guard++) {
        const hit = fixed.find((f) => s < f.e + buffer && f.s - buffer < s + dur);
        if (!hit) break;
        const before = hit.s - buffer - s;
        if (before >= Math.max(MIN_DUR, dur / 2)) {
          dur = before;
          break;
        }
        s = hit.e + buffer;
      }
      placed.push({ ...x, s, e: s + dur });
      cursor = s + dur + buffer;
    }
    const end = Math.max(0, ...placed.map((p) => p.e));
    return { placed, overflow: end > we };
  };

  let r = attempt(true, 1);
  if (r.overflow) {
    // pull only the tail earlier, as little as needed; keep everything else at its intended time
    const pulled = pullBack(r.placed, fixed, buffer, ws, we);
    if (pulled) r = { placed: pulled, overflow: false };
  }
  if (r.overflow) r = attempt(false, 1);
  if (r.overflow) {
    const flexMins = flex.reduce((s, x) => s + (x.e - x.s), 0);
    const fixedMins = fixed.reduce((s, x) => s + (x.e - x.s) + 2 * buffer, 0);
    const room = we - ws - fixedMins - buffer * Math.max(0, flex.length - 1);
    if (flexMins > 0 && room > 0) r = attempt(false, Math.max(0.1, room / flexMins));
  }
  return [...fixed, ...r.placed];
}

/**
 * Backward pass: the last item ends by the window end, each earlier item ends a buffer before the
 * next one starts, and items already early enough stay put. Null if that breaks the opening or a
 * fixed item (the caller then packs).
 */
function pullBack(placed: Slot[], fixed: Slot[], buffer: number, ws: number, we: number): Slot[] | null {
  const out = placed.map((x) => ({ ...x }));
  let limit = we;
  for (let i = out.length - 1; i >= 0; i--) {
    const x = out[i];
    if (x.e > limit) {
      const dur = x.e - x.s;
      x.e = limit;
      x.s = limit - dur;
    }
    limit = x.s - buffer;
  }
  const ok = out.every((x) => x.s >= ws && !fixed.some((f) => x.s < f.e + buffer && f.s - buffer < x.e));
  return ok ? out : null;
}

function placeSetup(dayItems: Slot[], placed: Slot[], rules: Required<ScheduleRules>, day: number, main: string): Slot[] {
  const setups = dayItems.filter((x) => x.kind === "setup");
  const first = Math.min(...placed.map((p) => p.s));
  if (!Number.isFinite(first)) return setups;
  const firstIn = (space: string) => {
    const xs = placed.filter((p) => norm(p.space) === norm(space)).map((p) => p.s);
    return xs.length ? Math.min(...xs) : first;
  };
  if (setups.length === 0) {
    if (day !== 1) return [];
    const s = Math.max(0, first - rules.setupMinutes);
    return [
      {
        id: `auto-setup-d${day}`,
        day,
        s,
        e: first,
        start: "",
        end: "",
        title: "Setup",
        kind: "setup",
        space: main,
        ownerRole: "Venue lead",
        rationale: `Added by the scheduler: ${rules.setupMinutes} min setup before the ${fromMin(first)} opening (planning rule).`,
        order: -1,
      },
    ];
  }
  return setups.map((x) => {
    const end = firstIn(x.space);
    if (x.e <= end) return x; // already done before the opening
    const dur = Math.max(MIN_DUR, x.e - x.s);
    return { ...x, s: Math.max(0, end - dur), e: end };
  });
}

function placeTeardown(dayItems: Slot[], placed: Slot[], rules: Required<ScheduleRules>, day: number, days: number, main: string): Slot[] {
  const tears = dayItems.filter((x) => x.kind === "teardown");
  const last = Math.max(...placed.map((p) => p.e));
  if (!Number.isFinite(last)) return tears;
  const lastIn = (space: string) => {
    const xs = placed.filter((p) => norm(p.space) === norm(space)).map((p) => p.e);
    return xs.length ? Math.max(...xs) : last;
  };
  if (tears.length === 0) {
    if (day !== days) return [];
    return [
      {
        id: `auto-teardown-d${day}`,
        day,
        s: Math.min(last, LAST - MIN_DUR),
        e: Math.min(LAST, last + rules.teardownMinutes),
        start: "",
        end: "",
        title: "Teardown",
        kind: "teardown",
        space: main,
        ownerRole: "Venue lead",
        rationale: `Added by the scheduler: ${rules.teardownMinutes} min teardown after the last item (planning rule).`,
        order: 1e6,
      },
    ];
  }
  return tears.map((x) => {
    const start = Math.min(Math.max(x.s, lastIn(x.space)), LAST - MIN_DUR);
    return { ...x, s: start, e: Math.min(LAST, start + Math.max(MIN_DUR, x.e - x.s)) };
  });
}

/**
 * For days longer than 4 h: wherever more than `mealEveryHours` pass without a meal or break
 * (by intended times), add one in the main space at the boundary before the limit.
 */
function ensureBreaks(dayItems: Slot[], rules: Required<ScheduleRules>, ws: number, we: number, main: string, day: number): Slot[] {
  if (we - ws <= 4 * 60) return dayItems;
  const limit = rules.mealEveryHours * 60;
  const items = [...dayItems];
  for (let k = 0; k < 6; k++) {
    const anchors = [ws, ...items.filter((x) => x.kind === "meal" || x.kind === "break").map((x) => x.e).sort((a, b) => a - b)];
    const stops = [...items.filter((x) => x.kind === "meal" || x.kind === "break").map((x) => x.s), we].sort((a, b) => a - b);
    let gapStart = -1;
    for (const a of anchors) {
      const next = stops.find((s) => s >= a) ?? we;
      if (next - a > limit) {
        gapStart = a;
        break;
      }
    }
    if (gapStart < 0) break;
    // the boundary between main-space items closest to (but not after) the limit
    const target = gapStart + limit - 30;
    const boundaries = items
      .filter((x) => norm(x.space) === norm(main) && x.kind !== "setup" && x.kind !== "teardown" && x.s > gapStart + 60 && x.s <= target)
      .map((x) => x.s);
    const at = boundaries.length ? Math.max(...boundaries) : Math.min(target, we - 30);
    const isMeal = (at >= 12 * 60 && at <= 14 * 60 + 30) || (at >= 19 * 60 && at <= 21 * 60);
    const dur = isMeal ? 45 : 20;
    items.push({
      id: `auto-break-d${day}-${k + 1}`,
      day,
      s: at,
      e: at + dur,
      start: "",
      end: "",
      title: isMeal ? (at < 17 * 60 ? "Lunch break" : "Dinner break") : "Tea break",
      kind: isMeal ? "meal" : "break",
      space: main,
      ownerRole: "Hospitality lead",
      rationale: `Added by the scheduler: a meal or break at least every ${rules.mealEveryHours} hours for a ${((we - ws) / 60).toFixed(1)} h event (planning rule).`,
      order: -0.5,
    });
  }
  return items;
}
