"use client";

import { useEffect, useRef } from "react";
import type { MotionValue } from "motion/react";
import { chapterAt, easeOut } from "./chapters";

/**
 * One canvas, one particle system, five target shapes (spec 01 §2):
 * 0 scattered task dots · 1 three counter bars · 2 a timeline with red overlaps and a budget spill ·
 * 3 three orbiting agent clusters (red caught by the Devil's Advocate, returned green) · 4 a halo around the phone.
 * Positions and colours are pure functions of scroll progress (plus a slow drift), so scrubbing
 * backwards replays exactly. rAF pauses when off screen or the tab is hidden.
 */

type RGB = [number, number, number];
const IVORY: RGB = [245, 242, 234];
const MIST: RGB = [150, 160, 190];
const SAFFRON: RGB = [242, 163, 58];
const INDIGO: RGB = [110, 123, 255];
const CRIMSON: RGB = [229, 72, 77];
const GREEN: RGB = [47, 182, 124];
const CLUSTER: RGB[] = [INDIGO, SAFFRON, CRIMSON];
/** How much each shape drifts (1 = loose dots, small = crisp shape). */
const LOOSE = [1, 0.1, 0.08, 0.04, 0.22];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type World = {
  n: number;
  w: number;
  h: number;
  /** static targets 0,1,2,4 as x,y pairs; 3 is computed per frame */
  tgt: Float32Array[];
  /** orbit params for shape 3 */
  orbitR: Float32Array;
  orbitA: Float32Array;
  centers: [number, number][];
  /** particle flags: red in the timeline chapter */
  red: Uint8Array;
  phase: Float32Array;
  size: Float32Array;
  alpha: Float32Array;
};

/** Where the visual sits: right half on wide screens, lower half on phones. */
function visualBox(w: number, h: number) {
  return w >= 900 ? { x: w * 0.52, y: h * 0.18, w: w * 0.4, h: h * 0.66 } : { x: w * 0.06, y: h * 0.54, w: w * 0.74, h: h * 0.36 };
}

function build(w: number, h: number, n: number): World {
  const r = rng(20261209);
  const box = visualBox(w, h);
  const tgt = [0, 1, 2, 3, 4].map(() => new Float32Array(n * 2));
  const red = new Uint8Array(n);
  const orbitR = new Float32Array(n);
  const orbitA = new Float32Array(n);
  const phase = new Float32Array(n);
  const size = new Float32Array(n);
  const alpha = new Float32Array(n);
  const short = Math.min(box.w, box.h);
  const centers: [number, number][] = [
    [box.x + box.w * 0.5, box.y + box.h * 0.2],
    [box.x + box.w * 0.2, box.y + box.h * 0.78],
    [box.x + box.w * 0.8, box.y + box.h * 0.78],
  ];
  // timeline geometry (shape 2)
  const lineY = box.y + box.h * 0.4;
  const slots = 6;
  const slotW = box.w / slots;
  const overlapX0 = box.x + slotW * 3.6;
  const overlapX1 = box.x + slotW * 4.15;
  const budgetY = lineY + Math.max(40, box.h * 0.22);
  const budgetMark = box.x + box.w * 0.78;

  for (let i = 0; i < n; i++) {
    phase[i] = r() * Math.PI * 2;
    size[i] = 1.2 + r() * 1.4;
    alpha[i] = 0.45 + r() * 0.5;
    // 0: scattered
    tgt[0][i * 2] = r() * w;
    tgt[0][i * 2 + 1] = r() * h;
    // 1: three counter bars (full, 80 %, 33 %) under the three numbers
    const bar = i % 3;
    const fill = [1, 0.8, 0.33][bar];
    tgt[1][i * 2] = box.x + r() * box.w * fill;
    tgt[1][i * 2 + 1] = box.y + (bar + 0.5) * (box.h / 3) + 30 + (r() - 0.5) * 8;
    // 2: timeline slots (70 %) and a budget bar (30 %)
    if (r() < 0.7) {
      const s = Math.floor(r() * slots);
      // slot 4 starts early, overlapping slot 3
      const x0 = box.x + s * slotW + (s === 4 ? -slotW * 0.4 : 4);
      const x = x0 + r() * (slotW - 8);
      const y = lineY + (r() - 0.5) * 26 + (s === 4 ? 14 : 0);
      tgt[2][i * 2] = x;
      tgt[2][i * 2 + 1] = y;
      if (x > overlapX0 && x < overlapX1) red[i] = 1;
    } else {
      const x = box.x + r() * box.w * 0.95;
      tgt[2][i * 2] = x;
      tgt[2][i * 2 + 1] = budgetY + (r() - 0.5) * 10;
      if (x > budgetMark) red[i] = 1;
    }
    // 3: orbit radius and start angle; cluster from index
    orbitR[i] = short * 0.15 * Math.sqrt(r()) + 6;
    orbitA[i] = r() * Math.PI * 2;
    // 4: halo around the phone
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const ang = r() * Math.PI * 2;
    const rx = Math.min(box.w * 0.48, w >= 900 ? 230 : box.w * 0.48) * (0.85 + r() * 0.3);
    const ry = Math.min(box.h * 0.55, w >= 900 ? 330 : box.h * 0.55) * (0.85 + r() * 0.3);
    tgt[4][i * 2] = cx + Math.cos(ang) * rx;
    tgt[4][i * 2 + 1] = cy + Math.sin(ang) * ry;
  }
  return { n, w, h, tgt, orbitR, orbitA, centers, red, phase, size, alpha };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default function ParticleCanvas({ progress }: { progress: MotionValue<number> }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let world: World | null = null;
    let raf = 0;
    let visible = true;
    let dpr = 1;

    const resize = () => {
      const { width: w, height: h } = canvas.getBoundingClientRect();
      if (!w || !h) return;
      const mobile = w < 640;
      dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      world = build(w, h, mobile ? 560 : 1400);
    };

    // per-particle colour for a shape at a local chapter time
    const colour = (wd: World, i: number, shape: number, local: number): RGB => {
      if (shape === 0) return i % 9 === 0 ? MIST : IVORY;
      if (shape === 1) return i % 3 === 0 ? SAFFRON : IVORY;
      if (shape === 2) return wd.red[i] ? CRIMSON : IVORY;
      if (shape === 3) {
        if (wd.red[i]) {
          const g = easeOut((local - 0.55) / 0.35);
          return [lerp(CRIMSON[0], GREEN[0], g), lerp(CRIMSON[1], GREEN[1], g), lerp(CRIMSON[2], GREEN[2], g)];
        }
        return CLUSTER[i % 3];
      }
      return i % 11 === 0 ? GREEN : MIST;
    };

    const pos = (wd: World, i: number, shape: number, local: number, time: number): [number, number] => {
      if (shape !== 3) return [wd.tgt[shape][i * 2], wd.tgt[shape][i * 2 + 1]];
      // red particles are caught by the Devil's Advocate, then returned to the Workhorse
      const cluster = wd.red[i] ? (local < 0.6 ? 2 : 1) : i % 3;
      const [cx, cy] = wd.centers[cluster];
      const a = wd.orbitA[i] + time * (0.35 + (i % 5) * 0.06) * (cluster === 1 ? -1 : 1);
      return [cx + Math.cos(a) * wd.orbitR[i], cy + Math.sin(a) * wd.orbitR[i] * 0.8];
    };

    const frame = (now: number) => {
      raf = 0;
      if (!world || !visible) return;
      const wd = world;
      const time = now / 1000;
      const { k, local } = chapterAt(progress.get());
      const to = Math.max(0, k - 1);
      const from = Math.max(0, to - 1);
      const m = k <= 1 ? 1 : easeOut(local / 0.45);
      const loose = lerp(LOOSE[from], LOOSE[to], m);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, wd.w, wd.h);
      for (let i = 0; i < wd.n; i++) {
        const [ax, ay] = pos(wd, i, from, 1, time);
        const [bx, by] = pos(wd, i, to, local, time);
        const ph = wd.phase[i];
        const drift = 18 * loose;
        const x = lerp(ax, bx, m) + Math.sin(time * 0.6 + ph) * drift;
        const y = lerp(ay, by, m) + Math.cos(time * 0.5 + ph * 1.3) * drift;
        const ca = colour(wd, i, from, 1);
        const cb = colour(wd, i, to, local);
        const c0 = Math.round(lerp(ca[0], cb[0], m));
        const c1 = Math.round(lerp(ca[1], cb[1], m));
        const c2 = Math.round(lerp(ca[2], cb[2], m));
        ctx.fillStyle = `rgba(${c0},${c1},${c2},${wd.alpha[i]})`;
        const s = wd.size[i];
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
      raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && visible && document.visibilityState === "visible") raf = requestAnimationFrame(frame);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      kick();
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) kick();
    });
    io.observe(canvas);
    const onVis = () => {
      if (document.visibilityState === "visible") kick();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    document.addEventListener("visibilitychange", onVis);
    kick();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [progress]);

  return <canvas ref={ref} aria-hidden className="fx absolute inset-0 h-full w-full" />;
}
