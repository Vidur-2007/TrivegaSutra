import type { HealthScore, Objection } from "@/lib/contracts";

export const SEVERITY_PENALTY: Record<Objection["severity"], number> = { blocker: 25, major: 10, minor: 3 };

/** 100 − 25 per open blocker − 10 per open major − 3 per open minor, floored at 0 (spec 02 §2.6). */
export const healthScore: HealthScore = (_checks, objections) =>
  Math.max(0, 100 - objections.filter((o) => o.status === "open").reduce((s, o) => s + SEVERITY_PENALTY[o.severity], 0));
