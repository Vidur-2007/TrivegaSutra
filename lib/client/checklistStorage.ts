"use client";

import { useCallback, useEffect, useState } from "react";

const key = (planId: string) => `tv-checklist:${planId}`;

export function loadTicks(planId: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(key(planId));
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveTicks(planId: string, ticks: Record<string, boolean>) {
  try {
    localStorage.setItem(key(planId), JSON.stringify(ticks));
  } catch {
    /* storage full or blocked: ticks stay in memory */
  }
}

/** Checkbox state for a plan's checklist, persisted per plan id. */
export function useChecklistTicks(planId: string | null) {
  const [ticks, setTicks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    // Sync from localStorage when the plan changes (external store read).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTicks(planId ? loadTicks(planId) : {});
  }, [planId]);

  const toggle = useCallback(
    (taskId: string, value: boolean) => {
      setTicks((prev) => {
        const next = { ...prev, [taskId]: value };
        if (planId) saveTicks(planId, next);
        return next;
      });
    },
    [planId],
  );

  return { ticks, toggle };
}
