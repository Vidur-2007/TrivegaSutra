import type { Language } from "@/lib/contracts";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹ with Indian (lakh) grouping, no decimals, in every language (master spec §7). */
export const formatINR = (n: number) => inr.format(Math.round(n));

/** Plain number with lakh grouping. */
export const formatNumber = (n: number) => num.format(n);

/** Digits only (for a budget text field): "200000" → "2,00,000". Empty stays empty. */
export function groupDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  return digits ? num.format(Number(digits)) : "";
}

const localeOf = (lang: Language) => `${lang}-IN`;

/** YYYY-MM-DD → localized date, without timezone drift. */
export function formatDate(ymd: string, lang: Language, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return ymd;
  return new Intl.DateTimeFormat(localeOf(lang), { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Local YYYY-MM-DD for "today". */
export function todayYmd(now: Date = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Whole days from a to b (YYYY-MM-DD), b − a. */
export function daysBetween(a: string, b: string) {
  const t = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((t(b) - t(a)) / 86_400_000);
}

/** "HH:mm" → minutes since midnight. */
export const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** mm:ss for an elapsed timer. */
export function formatElapsed(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
