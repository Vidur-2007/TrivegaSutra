"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { Plan, ReplanChange } from "@/lib/contracts";
import { useT } from "@/lib/i18n";
import { failureText } from "@/lib/i18n/failure";
import { startReplanRun } from "@/lib/client/run";

/** Runs a replan and reports the outcome with a toast. `onDone` fires only on success. */
export function useReplan(onDone?: () => void) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const run = async (plan: Plan, change: ReplanChange) => {
    setBusy(true);
    const { outcome, code, message } = await startReplanRun(plan, change);
    setBusy(false);
    if (outcome === "unavailable") toast.info(t("replan.unavailable"));
    else if (outcome === "error") toast.error(t("replan.failed", { msg: failureText(t, code, message) }));
    else if (outcome === "ok") {
      toast.success(t("replan.done"));
      onDone?.();
    }
  };
  return { busy, run };
}
