/** Scroll ranges (0–1 over the story track). Index 0 is the hero; 1–5 are the chapters. */
export const RANGES: [number, number][] = [
  [0, 0.08],
  [0.08, 0.26],
  [0.26, 0.44],
  [0.44, 0.62],
  [0.62, 0.8],
  [0.8, 1],
];

/** Which range `p` falls in, and how far through it (0–1). */
export function chapterAt(p: number): { k: number; local: number } {
  const x = Math.min(1, Math.max(0, p));
  for (let k = RANGES.length - 1; k >= 0; k--) {
    const [s, e] = RANGES[k];
    if (x >= s) return { k, local: Math.min(1, (x - s) / (e - s)) };
  }
  return { k: 0, local: 0 };
}

/** Opacity keyframes for a range: fade in, hold, fade out (the last one stays). */
export function fadeFrames(k: number): { at: number[]; op: number[] } {
  const [s, e] = RANGES[k];
  const f = 0.025;
  if (k === 0) return { at: [0, e - f, e], op: [1, 1, 0] };
  if (k === RANGES.length - 1) return { at: [s, s + f, 1], op: [0, 1, 1] };
  return { at: [s, s + f, e - f, e], op: [0, 1, 1, 0] };
}

export const easeOut = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
