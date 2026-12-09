"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Decision } from "@/lib/ops";

/** The organiser's decision log, per plan id. Kept in localStorage only; nothing leaves the browser. */
export const DECISIONS_KEY = "tv-ops-decisions";

type DecisionState = {
  logs: Record<string, Decision[]>;
  add: (planId: string, d: Omit<Decision, "id">) => void;
  setOutcome: (planId: string, id: string, outcome: Decision["outcome"]) => void;
  remove: (planId: string, id: string) => void;
};

const safeStorage = createJSONStorage(() => ({
  getItem: (k: string) => localStorage.getItem(k),
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* quota exceeded: keep the in-memory log */
    }
  },
  removeItem: (k: string) => localStorage.removeItem(k),
}));

let seq = 0;
const newId = () => `${Date.now().toString(36)}-${(seq++).toString(36)}`;

export const useDecisions = create<DecisionState>()(
  persist(
    (set) => ({
      logs: {},
      add: (planId, d) => set((s) => ({ logs: { ...s.logs, [planId]: [...(s.logs[planId] ?? []), { ...d, id: newId() }] } })),
      setOutcome: (planId, id, outcome) =>
        set((s) => ({ logs: { ...s.logs, [planId]: (s.logs[planId] ?? []).map((d) => (d.id === id ? { ...d, outcome } : d)) } })),
      remove: (planId, id) => set((s) => ({ logs: { ...s.logs, [planId]: (s.logs[planId] ?? []).filter((d) => d.id !== id) } })),
    }),
    { name: DECISIONS_KEY, storage: safeStorage, skipHydration: true, partialize: ({ logs }) => ({ logs }) },
  ),
);

const EMPTY: Decision[] = [];

/** The log for one plan, read after mount so the server render and the first client render match. */
export function useDecisionLog(planId: string): Decision[] {
  useEffect(() => {
    if (!useDecisions.persist.hasHydrated()) void useDecisions.persist.rehydrate();
  }, []);
  return useDecisions((s) => s.logs[planId] ?? EMPTY);
}
