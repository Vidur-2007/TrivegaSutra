"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { Plan, ReplanChange } from "@/lib/contracts";
import { useT } from "@/lib/i18n";
import { startReplanRun } from "@/lib/client/run";
import { useRunStore } from "@/lib/client/runStore";

/** Runs a replan and reports the outcome with a toast. `onDone` fires only on success. */
export function useReplan(onDone?: () => void) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const run = async (plan: Plan, change: ReplanChange) => {
    setBusy(true);
    const outcome = await startReplanRun(plan, change);
    setBusy(false);
    if (outcome === "unavailable") toast.info(t("replan.unavailable"));
    else if (outcome === "error") toast.error(t("replan.failed", { msg: useRunStore.getState().error?.message ?? "" }));
    else if (outcome === "ok") {
      toast.success(t("replan.done"));
      onDone?.();
    }
  };
  return { busy, run };
}
