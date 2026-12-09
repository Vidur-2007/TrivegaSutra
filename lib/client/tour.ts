"use client";

import { create } from "zustand";

/** What the tour asks the current page to do when a step starts. */
export type TourAction = "sample" | "run" | "room" | "plan";

export type TourStep = {
  id: "intro" | "form" | "agents" | "review" | "plan" | "whatif" | "how" | "simulator" | "insights" | "live" | "suite";
  path: string;
  ms: number;
  action?: TourAction;
  /** CSS selector of the element the step is about; scrolled into view and outlined. */
  target?: string;
};

/** The 60-second tour: 11 steps, durations add up to 60 s. */
export const TOUR_STEPS: TourStep[] = [
  { id: "intro", path: "/", ms: 5000, target: "main h1" },
  { id: "form", path: "/plan", ms: 6000, action: "sample", target: "main form" },
  { id: "agents", path: "/plan", ms: 8000, action: "run", target: "section[aria-labelledby=room-title]" },
  { id: "review", path: "/plan", ms: 7000, action: "room", target: "section[aria-labelledby=room-title]" },
  { id: "plan", path: "/plan", ms: 6000, action: "plan", target: "section[aria-labelledby=plan-title]" },
  { id: "whatif", path: "/plan", ms: 5000, action: "plan", target: "[data-tour=whatif]" },
  { id: "how", path: "/how-it-works", ms: 5000, target: "main h1" },
  { id: "simulator", path: "/simulator", ms: 5000, target: "main h1" },
  { id: "insights", path: "/insights", ms: 5000, target: "main h1" },
  { id: "live", path: "/live", ms: 4000, target: "main h1" },
  { id: "suite", path: "/suite", ms: 4000, target: "main h1" },
];

type TourState = {
  active: boolean;
  index: number;
  paused: boolean;
  /** The latest action fired for the page; `n` changes on every fire so listeners can react once. */
  action: { name: TourAction | null; n: number };
  start: () => void;
  stop: () => void;
  next: () => void;
  back: () => void;
  togglePause: () => void;
  fire: (name: TourAction) => void;
};

export const useTour = create<TourState>()((set, get) => ({
  active: false,
  index: 0,
  paused: false,
  action: { name: null, n: 0 },
  start: () => set({ active: true, index: 0, paused: false }),
  stop: () => set({ active: false, index: 0, paused: false, action: { name: null, n: get().action.n + 1 } }),
  next: () => {
    const i = get().index + 1;
    if (i >= TOUR_STEPS.length) get().stop();
    else set({ index: i });
  },
  back: () => set({ index: Math.max(0, get().index - 1) }),
  togglePause: () => set({ paused: !get().paused }),
  fire: (name) => set({ action: { name, n: get().action.n + 1 } }),
}));

/** Calls `handler` each time the tour fires an action (not for the action current at mount). */
export function onTourAction(handler: (name: TourAction) => void) {
  return useTour.subscribe((s, prev) => {
    if (s.action.n !== prev.action.n && s.action.name) handler(s.action.name);
  });
}
