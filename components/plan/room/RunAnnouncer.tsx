"use client";

import { useT } from "@/lib/i18n";
import { useRunStore } from "@/lib/client/runStore";

/**
 * Spoken progress for the run. Lives at page level (not inside the Agent Room) so it keeps
 * announcing on phones while the Agent Room tab is hidden.
 */
export function RunAnnouncer() {
  const t = useT();
  const narration = useRunStore((s) => s.narration);
  const status = useRunStore((s) => s.status);
  const error = useRunStore((s) => s.error);
  const text = narration ? t(narration.key, narration.params) : "";
  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only">
      {text}
      {status === "failed" && error ? ` ${t("room.failed", { message: error.message })}` : ""}
    </div>
  );
}
