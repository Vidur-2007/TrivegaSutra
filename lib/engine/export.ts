/**
 * Exports (spec 02 §2.8). Pure, browser-safe (no Node APIs): session A calls them client-side.
 * CSV: UTF-8 BOM, CRLF, localized headers and values, translated task text when the plan has it.
 * ICS (RFC 5545): CRLF, lines folded at 75 octets without splitting a UTF-8 character, escaped
 * text, one VEVENT for the event (UTC; IST has no DST) and one all-day VEVENT per task due date.
 */
import type { Language, Plan, Task, ToCsv, ToIcs } from "@/lib/contracts";

const L = {
  en: {
    headers: ["Task", "Owner", "Priority", "Due date", "Status", "Category"],
    priority: { high: "High", medium: "Medium", low: "Low" },
    status: { todo: "To do", doing: "In progress", done: "Done" },
    due: "Due",
    owner: "Owner",
    guests: "Guests",
    budget: "Budget",
    planned: "Planned with TRIVEGA SUTRA. Quantities and costs are planning estimates.",
  },
  hi: {
    headers: ["कार्य", "ज़िम्मेदार", "प्राथमिकता", "नियत तिथि", "स्थिति", "श्रेणी"],
    priority: { high: "उच्च", medium: "मध्यम", low: "निम्न" },
    status: { todo: "करना है", doing: "चल रहा है", done: "पूरा" },
    due: "नियत",
    owner: "ज़िम्मेदार",
    guests: "मेहमान",
    budget: "बजट",
    planned: "TRIVEGA SUTRA से बनी योजना। मात्राएँ और लागत योजना के अनुमान हैं।",
  },
  te: {
    headers: ["పని", "బాధ్యులు", "ప్రాధాన్యత", "గడువు తేదీ", "స్థితి", "వర్గం"],
    priority: { high: "అధిక", medium: "మధ్యస్థ", low: "తక్కువ" },
    status: { todo: "చేయాలి", doing: "జరుగుతోంది", done: "పూర్తయింది" },
    due: "గడువు",
    owner: "బాధ్యులు",
    guests: "అతిథులు",
    budget: "బడ్జెట్",
    planned: "TRIVEGA SUTRA తో రూపొందించిన ప్రణాళిక. పరిమాణాలు, ఖర్చులు ప్రణాళిక అంచనాలు.",
  },
} as const satisfies Record<Language, unknown>;

/** Translated text for a field key (C's keys, e.g. `checklist.t1.title`), else the original. */
function tr(plan: Plan, lang: Language, key: string, fallback: string): string {
  if (lang === "en") return fallback;
  return plan.translations?.[lang]?.[key] || fallback;
}

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const;
const byDue = (a: Task, b: Task) =>
  (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];

// ───────────────────────────── CSV ─────────────────────────────

/** Quote when needed; neutralise spreadsheet formulas (a cell starting with = + - @ tab or CR). */
export function csvCell(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const toCsv: ToCsv = (plan, lang) => {
  const s = L[lang] ?? L.en;
  const rows = [
    [...s.headers],
    ...[...plan.checklist].sort(byDue).map((t) => [
      tr(plan, lang, `checklist.${t.id}.title`, t.title),
      tr(plan, lang, `checklist.${t.id}.ownerRole`, t.ownerRole),
      s.priority[t.priority],
      t.dueDate ?? "",
      s.status[t.status],
      tr(plan, lang, `checklist.${t.id}.category`, t.category),
    ]),
  ];
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
};

// ───────────────────────────── ICS ─────────────────────────────

/** RFC 5545 TEXT escaping. */
export function icsText(v: string): string {
  return v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

const encoder = new TextEncoder();

/** Fold a content line at 75 octets (continuation lines start with one space), never inside a character. */
export function foldLine(line: string): string {
  if (encoder.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const n = encoder.encode(ch).length;
    if (bytes + n > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
      limit = 74; // the leading space takes one octet
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymdCompact = (ymd: string) => ymd.replace(/-/g, "");

/** "YYYY-MM-DD" + "HH:mm" in IST → UTC "YYYYMMDDTHHMMSSZ". */
function istToUtc(ymd: string, hm: string, addDays = 0): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const [h, min] = hm.split(":").map(Number);
  const u = new Date(Date.UTC(y, m - 1, d + addDays, h, min) - 330 * 60_000);
  return `${u.getUTCFullYear()}${pad(u.getUTCMonth() + 1)}${pad(u.getUTCDate())}T${pad(u.getUTCHours())}${pad(u.getUTCMinutes())}00Z`;
}

function nextDay(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const u = new Date(Date.UTC(y, m - 1, d + 1));
  return `${u.getUTCFullYear()}${pad(u.getUTCMonth() + 1)}${pad(u.getUTCDate())}`;
}

function stamp(iso: string): string {
  const t = Date.parse(iso);
  const u = new Date(Number.isFinite(t) ? t : 0);
  return `${u.getUTCFullYear()}${pad(u.getUTCMonth() + 1)}${pad(u.getUTCDate())}T${pad(u.getUTCHours())}${pad(u.getUTCMinutes())}${pad(u.getUTCSeconds())}Z`;
}

const inr = (n: number) => `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n)}`;
const uidPart = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, "-");

export const toIcs: ToIcs = (plan, lang) => {
  const s = L[lang] ?? L.en;
  const { input } = plan;
  const title = input.title || input.customType || input.eventType.replace(/_/g, " ");
  const dtstamp = stamp(plan.createdAt);
  const overnight = input.endTime <= input.startTime;
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//TRIVEGA SUTRA//Event plan//${lang.toUpperCase()}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(title)}`,
    "BEGIN:VEVENT",
    `UID:${uidPart(plan.id)}.event@trivega-sutra`,
    `DTSTAMP:${dtstamp}`,
    `DTSTART:${istToUtc(input.date, input.startTime)}`,
    `DTEND:${istToUtc(input.date, input.endTime, input.days - 1 + (overnight ? 1 : 0))}`,
    `SUMMARY:${icsText(title)}`,
    ...(input.city ? [`LOCATION:${icsText(input.city)}`] : []),
    `DESCRIPTION:${icsText(`${s.guests}: ${input.guests}\n${s.budget}: ${inr(input.budget)}\n${s.planned}`)}`,
    "END:VEVENT",
  ];
  for (const t of [...plan.checklist].sort(byDue)) {
    if (!t.dueDate) continue;
    const name = tr(plan, lang, `checklist.${t.id}.title`, t.title);
    const owner = tr(plan, lang, `checklist.${t.id}.ownerRole`, t.ownerRole);
    const category = tr(plan, lang, `checklist.${t.id}.category`, t.category);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${uidPart(plan.id)}.${uidPart(t.id)}@trivega-sutra`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${ymdCompact(t.dueDate)}`,
      `DTEND;VALUE=DATE:${nextDay(t.dueDate)}`,
      `SUMMARY:${icsText(`${s.due}: ${name}`)}`,
      `DESCRIPTION:${icsText(`${s.owner}: ${owner}\n${s.headers[2]}: ${s.priority[t.priority]}\n${s.headers[5]}: ${category}`)}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
};
