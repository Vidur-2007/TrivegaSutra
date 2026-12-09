/**
 * Live event impact and recovery (no model calls).
 *
 * An incident on the event day (an item delayed or cancelled) is propagated through the plan:
 * same-space items that must move, owners double-booked, the end of the day, related tasks and
 * their dependents in the task graph. Then up to three recovery options are built in code, each
 * re-timed by the engine's scheduler, and validated by the engine's 24 rule checks plus hard
 * constraints (the Devil's Advocate's rule layer). The organiser approves one; the result is a
 * new plan version with a diff and a message per affected owner role.
 * Costs come only from playbook per-guest bands (planning estimates).
 *
 *   types.ts    incidents, impacts, options, notices
 *   impact.ts   analyseImpact: where the incident reaches
 *   options.ts  recoveryOptions: build, validate and rank the options
 *   apply.ts    applyRecovery: new version, diff, notices per role
 */
export * from "./types";
export { analyseImpact } from "./impact";
export { recoveryOptions } from "./options";
export { applyRecovery } from "./apply";
export { budgetLineFor, clash } from "./shared";
