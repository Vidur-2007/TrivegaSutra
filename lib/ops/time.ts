// Small date and time helpers shared by the Operations Desk tools. Dates are YYYY-MM-DD, times HH:mm.

/** "09:30" → 570. */
export const toMin = (t: string): number => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

/** 570 → "09:30" (wraps past midnight). */
export const toHm = (min: number): string => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

const utc = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));

/** Whole days from a to b (negative when b is earlier). */
export const daysBetween = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / 86_400_000);

/** ymd plus n days. */
export const addDays = (ymd: string, n: number): string => new Date(utc(ymd) + n * 86_400_000).toISOString().slice(0, 10);

/**
 * Reads a clock time from free text: "10 AM", "10:30am", "6.15 pm", "18:00", "noon".
 * Returns minutes after midnight, or null when there is none.
 */
export function parseClock(s: string): number | null {
  if (/\bnoon\b/i.test(s)) return 12 * 60;
  if (/\bmidnight\b/i.test(s)) return 0;
  const ampm = s.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*([ap])\.?\s*m\b\.?/i);
  if (ampm) {
    let h = Number(ampm[1]) % 12;
    if (ampm[3].toLowerCase() === "p") h += 12;
    return h * 60 + Number(ampm[2] ?? 0);
  }
  const h24 = s.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  return h24 ? Number(h24[1]) * 60 + Number(h24[2]) : null;
}

/** Every clock time in a piece of text, in order. */
export function allClocks(s: string): number[] {
  const out: number[] = [];
  const re = /\b\d{1,2}(?:[:.]\d{2})?\s*[ap]\.?\s*m\b\.?|\b(?:[01]?\d|2[0-3])[:.][0-5]\d\b|\bnoon\b/gi;
  for (const m of s.match(re) ?? []) {
    const v = parseClock(m);
    if (v !== null) out.push(v);
  }
  return out;
}
