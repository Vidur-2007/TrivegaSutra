"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type TextSize = 100 | 115 | 130;
export type MotionPref = "system" | "reduce" | "full";

export type A11ySettings = {
  textSize: TextSize;
  highContrast: boolean;
  /** overrides the OS setting both ways (master spec §6) */
  motion: MotionPref;
  easyFont: boolean;
  simpleView: boolean;
};

export const A11Y_DEFAULTS: A11ySettings = {
  textSize: 100,
  highContrast: false,
  motion: "system",
  easyFont: false,
  simpleView: false,
};

export const A11Y_STORAGE_KEY = "tv-a11y";

type A11yState = A11ySettings & {
  set: <K extends keyof A11ySettings>(key: K, value: A11ySettings[K]) => void;
  reset: () => void;
};

export const useA11yStore = create<A11yState>()(
  persist(
    (set) => ({
      ...A11Y_DEFAULTS,
      set: (key, value) => set({ [key]: value } as Partial<A11ySettings>),
      reset: () => set(A11Y_DEFAULTS),
    }),
    {
      name: A11Y_STORAGE_KEY,
      skipHydration: true,
      partialize: ({ textSize, highContrast, motion, easyFont, simpleView }) => ({ textSize, highContrast, motion, easyFont, simpleView }),
    },
  ),
);

/** Applies settings as data attributes on <html> (spec 01 §6). Pure DOM, testable. */
export function applyA11y(s: A11ySettings, root: HTMLElement = document.documentElement) {
  root.dataset.textSize = String(s.textSize);
  if (s.highContrast) root.dataset.contrast = "high";
  else delete root.dataset.contrast;
  if (s.motion === "system") delete root.dataset.motion;
  else root.dataset.motion = s.motion === "reduce" ? "reduced" : "full";
  if (s.easyFont) root.dataset.font = "easy";
  else delete root.dataset.font;
  if (s.simpleView) root.dataset.view = "simple";
  else delete root.dataset.view;
}

/** Whether motion should be reduced, combining the user's override with the OS setting. */
export function shouldReduceMotion(s: Pick<A11ySettings, "motion" | "simpleView">, osPrefersReduced: boolean) {
  if (s.simpleView) return true;
  if (s.motion === "reduce") return true;
  if (s.motion === "full") return false;
  return osPrefersReduced;
}
