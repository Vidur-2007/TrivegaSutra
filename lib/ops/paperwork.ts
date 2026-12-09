import type { Plan, ScheduleItem } from "@/lib/contracts";
import type { Level } from "./plan-checks";
import { allClocks, parseClock, toHm, toMin } from "./time";

// Reading the organiser's own paperwork: vendor contracts, meeting notes and team messages.
// Rule-based text reading; nothing leaves the browser and no model is called.

const sentences = (text: string) =>
  text
    .replace(/\r/g, "")
    .split(/\n+|(?<=[.;!?])\s+(?=[A-Z0-9("])/)
    .map((s) => s.trim().replace(/^[-*•\d.)\s]+(?=\S)/, ""))
    .filter((s) => s.length > 3);

// ───────────── Contract obligation tracker and risk analyser ─────────────

export interface Obligation {
  id: string;
  text: string;
  time: string | null;
  quantity: string | null;
}

export interface ClauseRisk {
  level: Level;
  kind: string;
  text: string;
  why: string;
}

// words that end a quantity phrase ("2 technicians until 8 PM" → "2 technicians")
const QTY_STOP = new Set(["until", "till", "by", "for", "and", "at", "in", "on", "of", "to", "before", "after", "from", "per", "each", "will", "shall", "must"]);
const OBLIGATION = /\b(must|shall|will|agrees? to|is responsible for|responsible for|to provide|to deliver|guarantees?|ensure)\b/i;
const RISKS: { kind: string; level: Level; re: RegExp; why: string }[] = [
  { kind: "Cancellation penalty", level: "high", re: /(cancel\w*).*(forfeit|penalt|non[- ]?refundable|full amount|100\s?%)|(forfeit|penalt|non[- ]?refundable).*(cancel\w*)/i, why: "You could lose money if plans change." },
  { kind: "Non-refundable advance", level: "high", re: /non[- ]?refundable/i, why: "The advance is lost even if the vendor is at fault, unless stated otherwise." },
  { kind: "Open-ended charges", level: "medium", re: /additional charges?|extra charges?|subject to change|as applicable|at actuals?|charged separately|not included/i, why: "The final bill can grow beyond the quote." },
  { kind: "Liability excluded", level: "medium", re: /not (?:be )?(?:liable|responsible)|no liability|indemnif/i, why: "Damage or failure may fall on you." },
  { kind: "One-sided discretion", level: "medium", re: /sole discretion|reserves? the right|without (?:prior )?notice/i, why: "The vendor can change terms on its own." },
  { kind: "Full payment upfront", level: "medium", re: /(100\s?%|full(?: payment)?)\s+(?:advance|in advance|upfront|before)/i, why: "You keep no payment to hold the vendor to delivery." },
  { kind: "Vague delivery", level: "low", re: /\b(as soon as possible|asap|best effort|approximately|tentative)\b/i, why: "There is no firm commitment to hold them to." },
];

/**
 * Contract Obligation Tracker plus Contract Risk Analyser. Pulls every commitment (with its time
 * and quantity) out of pasted contract text and flags risky clauses. A review aid, not legal advice.
 */
export function readContract(text: string): { obligations: Obligation[]; risks: ClauseRisk[]; gaps: string[] } {
  const ss = sentences(text);
  const obligations = ss.filter((s) => OBLIGATION.test(s)).map((s, i) => {
    const t = allClocks(s)[0];
    const q = s.match(/\b(\d[\d,]*)\s+(?!(?:am|pm|a\.m|p\.m|hours?|hrs?|days?|minutes?|mins?)\b)([a-z][a-z-]+(?:\s[a-z-]+)?)/i);
    const noun = q ? q[2].split(" ").filter((w, k) => k === 0 || !QTY_STOP.has(w.toLowerCase())).slice(0, 2).join(" ") : "";
    return { id: `o${i + 1}`, text: s, time: t === undefined ? null : toHm(t), quantity: q ? `${q[1]} ${noun}` : null };
  });
  const risks: ClauseRisk[] = [];
  for (const s of ss) {
    for (const r of RISKS) {
      if (r.re.test(s) && !risks.some((x) => x.text === s && x.kind === r.kind)) risks.push({ level: r.level, kind: r.kind, text: s, why: r.why });
    }
  }
  const gaps: string[] = [];
  if (ss.length) {
    if (!obligations.some((o) => o.time)) gaps.push("No arrival or delivery time is written down.");
    if (!/force majeure|weather|act of god/i.test(text)) gaps.push("Nothing says what happens if weather or a force-majeure event stops the event.");
    if (!/\brefunds?\b|\brefunded\b/i.test(text)) gaps.push("No refund terms.");
    if (!/(backup|replacement|substitute|standby)/i.test(text)) gaps.push("No backup if equipment or staff fail on the day.");
  }
  return { obligations, risks, gaps };
}

// ───────────── Meeting-to-action converter ─────────────

export interface ActionItem {
  text: string;
  owner: string | null;
  due: string | null;
}

const DECISION = /\b(decided|agreed|approved|finali[sz]ed|confirmed|final call|we(?:'ll| will) go with|chosen)\b/i;
const ACTION = /\b(will|to do|todo|action|needs? to|should|must|follow up|send|book|call|confirm|arrange|prepare|share)\b/i;
const DUE = /\b(?:by|before|on|due)\s+((?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|tonight|today|eod|end of (?:day|week)|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}|\d{1,2}(?::\d{2})?\s*[ap]m|\d{1,2}[/-]\d{1,2})/i;

/**
 * Meeting-to-Action Converter: decisions, action items (with owner and deadline when the notes
 * say so) and open questions from pasted notes or a transcript. Owners are matched against the
 * plan's roles when a role is named.
 */
export function meetingToActions(text: string, roles: string[] = []): { decisions: string[]; actions: ActionItem[]; questions: string[] } {
  const decisions: string[] = [], actions: ActionItem[] = [], questions: string[] = [];
  for (const s of sentences(text)) {
    if (s.endsWith("?")) { questions.push(s); continue; }
    if (DECISION.test(s) && !/\b(will|needs? to|to do)\b/i.test(s)) { decisions.push(s); continue; }
    if (!ACTION.test(s)) { if (DECISION.test(s)) decisions.push(s); continue; }
    const role = roles.find((r) => s.toLowerCase().includes(r.toLowerCase()));
    const named = s.match(/@([A-Za-z][\w.-]*)/) ?? s.match(/^(?:action:\s*)?([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)(?:\s+will\b|\s+to\b|\s*:|\s+needs?\b|\s+should\b)/);
    const due = s.match(DUE);
    actions.push({ text: s, owner: role ?? (named && !/^(we|i|they|team|action|everyone|someone)$/i.test(named[1]) ? named[1] : null), due: due ? due[1] : null });
    if (DECISION.test(s)) decisions.push(s);
  }
  return { decisions, actions, questions };
}

// ───────────── Communication conflict detector ─────────────

export interface Conflict {
  level: Level;
  line: string;
  says: string;
  plan: string;
}

const KEYWORDS: Record<string, RegExp> = {
  setup: /\b(set ?up|setup|load[- ]in|access|crew)\b/i,
  teardown: /\b(tear ?down|teardown|pack[- ]?up|load[- ]out|wrap)\b/i,
  meal: /\b(lunch|dinner|breakfast|meal|food|catering)\b/i,
  break: /\b(tea|snacks?|coffee|break)\b/i,
};
const STOP = new Set(["and", "the", "with", "for", "from", "stage", "main", "event", "night"]);

function matchItem(line: string, items: ScheduleItem[]): ScheduleItem | null {
  let best: { s: ScheduleItem; n: number } | null = null;
  const low = line.toLowerCase();
  for (const s of items) {
    let n = s.title.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && !STOP.has(w) && low.includes(w)).length * 2;
    if (KEYWORDS[s.kind]?.test(line)) n += 2;
    if (n > (best?.n ?? 0)) best = { s, n };
  }
  return best && best.n >= 2 ? best.s : null;
}

/**
 * Communication Conflict Detector: reads pasted emails, chats or notices line by line and flags
 * any time that disagrees with the plan or with another message about the same thing.
 */
export function findConflicts(plan: Plan, text: string): Conflict[] {
  const out: Conflict[] = [];
  const seen = new Map<string, { at: number; line: string }>();
  for (const line of text.split(/\n+/).map((l) => l.trim()).filter(Boolean)) {
    const at = parseClock(line);
    if (at === null) continue;
    if (/\b(event|fest|programme|program|gates?|doors?)\b.*\b(start|begin|open)s?\b|\b(start|begin|open)s?\b.*\b(event|fest|programme|program|gates?|doors?)\b/i.test(line) && !/set ?up|access|crew/i.test(line)) {
      if (at !== toMin(plan.input.startTime)) out.push({ level: "high", line, says: toHm(at), plan: `Event starts at ${plan.input.startTime}` });
      continue;
    }
    const item = matchItem(line, plan.schedule);
    if (!item) continue;
    const ends = /\b(end|ends|finish|finishes|until|till|close|closes|wrap)\b/i.test(line);
    const planned = ends ? toMin(item.end) : toMin(item.start);
    if (Math.abs(at - planned) >= 10) {
      out.push({ level: Math.abs(at - planned) >= 60 ? "high" : "medium", line, says: toHm(at), plan: `${item.title}: ${item.start}–${item.end} (${item.space})` });
    }
    const key = `${item.id}:${ends ? "end" : "start"}`;
    const prev = seen.get(key);
    if (prev && prev.at !== at) out.push({ level: "high", line, says: toHm(at), plan: `Another message says ${toHm(prev.at)}: "${prev.line}"` });
    else if (!prev) seen.set(key, { at, line });
  }
  return out;
}
