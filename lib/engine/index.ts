/**
 * Rules engine (spec 02 §2). Pure TypeScript: no network, no LLM.
 * Signatures are fixed by lib/contracts/engine.ts.
 */
export { runChecks, CHECK_DEFS, type CheckId } from "./checks";
export { healthScore, SEVERITY_PENALTY } from "./health";
export { computeQuantities } from "./quantities";
export { allocateBudget } from "./budget";
export { placeSchedule } from "./schedule";
export { computeDueDates } from "./checklist";
export { diffPlans } from "./diff";
export { toCsv, toIcs } from "./export";
export { simulate, budgetCurve, suggestSavings, budgetCovering, playbookProposal, type SimulateResult, type BudgetCurvePoint, type SavingSuggestion } from "./simulate";
