"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Plan } from "@/lib/contracts";

/** Plans finished on this device, newest first. Kept in localStorage only; nothing leaves the browser. */
export const HISTORY_KEY = "tv-history";
export const HISTORY_MAX = 6;

export type SavedPlan = { plan: Plan; savedAt: number };

/** Pure: puts `plan` first, replacing an older version of the same plan id, capped at HISTORY_MAX. */
export function addToHistory(list: SavedPlan[], plan: Plan, now = Date.now()): SavedPlan[] {
  return [{ plan, savedAt: now }, ...list.filter((s) => s.plan.id !== plan.id)].slice(0, HISTORY_MAX);
}

/** A short human name for a plan: its title, else type, guests and date. */
export function planLabel(p: Plan): string {
  const i = p.input;
  return i.title?.trim() || `${i.customType?.trim() || i.eventType.replace(/_/g, " ")} · ${i.guests} · ${i.date}`;
}

type HistoryState = {
  saved: SavedPlan[];
  add: (plan: Plan) => void;
  remove: (id: string) => void;
  clear: () => void;
};

// A full localStorage must never break planning: writes that do not fit are dropped.
const safeStorage = createJSONStorage(() => ({
  getItem: (k: string) => localStorage.getItem(k),
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* quota exceeded: keep the in-memory list */
    }
  },
  removeItem: (k: string) => localStorage.removeItem(k),
}));

export const useHistory = create<HistoryState>()(
  persist(
    (set) => ({
      saved: [],
      add: (plan) => set((s) => ({ saved: addToHistory(s.saved, plan) })),
      remove: (id) => set((s) => ({ saved: s.saved.filter((x) => x.plan.id !== id) })),
      clear: () => set({ saved: [] }),
    }),
    { name: HISTORY_KEY, storage: safeStorage, skipHydration: true, partialize: ({ saved }) => ({ saved }) },
  ),
);

/** Reads the saved plans after mount (no hydration mismatch with the server render). */
export function useSavedPlans(): SavedPlan[] {
  useEffect(() => {
    if (!useHistory.persist.hasHydrated()) void useHistory.persist.rehydrate();
  }, []);
  return useHistory((s) => s.saved);
}
