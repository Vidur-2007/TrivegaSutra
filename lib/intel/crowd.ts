/** Crowd flow: the check-in queue and how guests spread across the programme. */
import type { Plan } from "@/lib/contracts";
import { fromMin, toMin } from "@/lib/engine/util";

// ───────────── 2 + 13. check-in queue ─────────────

export type CrowdOpts = { guests: number; arrivalWindowMin: number; counters: number; serviceSec: number };

/** Plan counters to run at this utilisation at most. */
const TARGET_UTILISATION = 0.85;

/**
 * Uniform arrivals over the window, one queue per counter (M/M/1 approximation per counter).
 * Overloaded counters build a queue that grows for the whole window.
 */
export function checkIn(o: CrowdOpts) {
  const lambda = o.guests / Math.max(1, o.arrivalWindowMin); // guests per minute
  const mu = 60 / Math.max(1, o.serviceSec); // guests per counter per minute
  const capacity = o.counters * mu;
  const rho = lambda / capacity;
  const overloaded = rho >= 1;
  const peakQueue = overloaded ? Math.round((lambda - capacity) * o.arrivalWindowMin) : 0;
  const waitMin = overloaded ? Math.round(peakQueue / capacity) : Math.round((rho / (mu * (1 - rho))) * 10) / 10;
  return {
    perMinute: Math.round(lambda * 10) / 10,
    utilisation: Math.round(rho * 100),
    countersNeeded: Math.ceil(lambda / (mu * TARGET_UTILISATION)),
    peakQueue,
    waitMin,
  };
}

// ───────────── crowd by half hour ─────────────

const SLOT_MIN = 30;

/** Guests split evenly across the programme items running at each half hour (assumption, labelled). */
export function crowdBySlot(plan: Plan, guests = plan.input.guests) {
  const out: { time: string; active: { space: string; title: string }[]; perSpace: number }[] = [];
  for (let m = toMin(plan.input.startTime); m < toMin(plan.input.endTime); m += SLOT_MIN) {
    const active = plan.schedule.filter(
      (s) => s.day === 1 && s.kind !== "setup" && s.kind !== "teardown" && toMin(s.start) <= m && m < toMin(s.end),
    );
    out.push({
      time: fromMin(m),
      active: active.map((s) => ({ space: s.space, title: s.title })),
      perSpace: active.length ? Math.round(guests / active.length) : guests,
    });
  }
  return out;
}
