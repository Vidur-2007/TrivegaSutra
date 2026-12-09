/** Small numeric helpers shared by the Data Lab models. */

/** A forecast with an expected value and a likely range. */
export type Range = { low: number; expected: number; high: number };

/** "HH:MM" → minutes after midnight. */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** Minutes after midnight → "HH:MM". */
export function toClock(minutes: number): string {
  const h = String(Math.floor(minutes / 60) % 24).padStart(2, "0");
  const m = String(Math.round(minutes % 60)).padStart(2, "0");
  return `${h}:${m}`;
}

export function mean(values: number[]): number {
  return values.length ? values.reduce((s, x) => s + x, 0) / values.length : 0;
}

/** Sample standard deviation (n − 1). */
export function stdDev(values: number[]): number {
  if (values.length < 2) return 0;
  const m = mean(values);
  return Math.sqrt(values.reduce((s, x) => s + (x - m) ** 2, 0) / (values.length - 1));
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** Logistic function: log-odds → probability. */
export function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

/** Round to `digits` decimals and return a number. */
export function fixed(x: number, digits: number): number {
  return Number(x.toFixed(digits));
}

/** Indian-grouped rupees, e.g. ₹1,20,000. */
export function rupees(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/** Parse "1, 2 3" into numbers, ignoring anything that is not a number. */
export function parseNums(text: string): number[] {
  return text
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
}

/** z-score for a one-sided 80 % interval (10th–90th percentile). */
export const Z80 = 1.28;
/** Width of an 80 % interval in standard deviations (2 × 1.28). */
export const Z80_WIDTH = 2.56;
