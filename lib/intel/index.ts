/**
 * Event Intelligence Suite: small, deterministic versions of many "event intelligence" ideas.
 *
 * No model calls and no invented data: every number comes from the plan, the playbook, the rule
 * checks, or values the organiser types in; every assumption is returned with a label.
 * The numbers in the section comments are the tool numbers on the /suite page.
 *
 *   preparation.ts  readiness score, AutoPilot, multi-objective score
 *   crowd.ts        check-in queue, crowd by half hour
 *   vendors.ts      vendor scoring, negotiation helper, budget leaks
 *   attendees.ts    concierge, sentiment radar, Event DNA
 *   knowledge.ts    accessibility coverage, quantity evidence, memory graph
 *   afterEvent.ts   actual vs planned, event report, sustainability
 */
import { CHECK_DEFS } from "@/lib/engine";

export * from "./preparation";
export * from "./crowd";
export * from "./vendors";
export * from "./attendees";
export * from "./knowledge";
export * from "./afterEvent";

/** How many rule checks the engine runs on every plan. */
export const RULE_CHECK_COUNT = Object.keys(CHECK_DEFS).length;
