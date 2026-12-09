"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Plan } from "@/lib/contracts";
import { fixtureRun } from "@/lib/contracts/fixtures";
import * as O from "@/lib/ops";
import { formatINR, todayYmd } from "@/lib/client/format";
import { useRunStore } from "@/lib/client/runStore";
import { DataSourceBar, type DataSource } from "@/components/site/DataSourceBar";
import { Chip, CopyButton, Empty, Meter, Tool, field, lbl } from "./ui";
import { Paperwork } from "./OpsPaperwork";
import { WrapUp } from "./OpsWrapup";

const TIER_LEVEL: Record<O.Reminder["tier"], O.Level> = { critical: "high", blocking: "medium", soon: "low", later: "low" };

/**
 * Operations Desk: the tools a team needs while running up to the event: plan checks,
 * reminders, briefings, change impact, paperwork reading, sponsors, decisions and handover.
 */
export function Ops() {
  const livePlan = useRunStore((s) => s.plan);
  const [choice, setChoice] = useState<DataSource>("sample");
  const sample = !(choice === "mine" && livePlan);
  const plan: Plan = sample || !livePlan ? fixtureRun.plan : livePlan;

  const [today, setToday] = useState(todayYmd());
  const [done, setDone] = useState<Set<string>>(new Set());
  const [verified, setVerified] = useState<Set<string>>(new Set());
  const [role, setRole] = useState("");
  const [moveId, setMoveId] = useState("");
  const [moveTo, setMoveTo] = useState("");

  const checks = useMemo(() => ({ feas: O.feasibility(plan), dq: O.dataQuality(plan), assume: O.assumptionAudit(plan), cont: O.contingencyAdvice(plan), briefs: O.departmentBriefs(plan) }), [plan]);
  const queue = O.reminderQueue(plan, today, done);
  const brief = checks.briefs.find((b) => b.role === role) ?? checks.briefs[0];
  const moving = plan.schedule.find((s) => s.id === moveId) ?? plan.schedule.find((s) => s.kind !== "setup") ?? plan.schedule[0];
  const impact = moving ? O.changeImpact(plan, moving.id, moveTo || moving.start) : null;

  const switchSource = (next: DataSource) => {
    // ticks and choices belong to the plan they were made on
    setChoice(next);
    setDone(new Set());
    setVerified(new Set());
    setRole("");
    setMoveId("");
    setMoveTo("");
  };
  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  const high = checks.feas.filter((f) => f.level === "high").length;

  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="font-serif text-3xl text-ivory sm:text-4xl">
        Operations Desk {sample && <span className="ml-2 rounded-full bg-[#F2A33A] px-3 py-1 align-middle font-sans text-sm text-[#1A1A1A]">Sample</span>}
      </h1>
      <p className="mt-2 max-w-3xl text-ivory/90">
        The tools a team needs while it runs up to the day: is the plan possible, who must act first, what each department needs to know, what the contracts and messages really say, what sponsors are still owed, and a handover anyone can pick up. All computed in your browser from the plan and what you paste. No AI calls; nothing is sent anywhere.
      </p>
      <DataSourceBar
        source={sample ? "sample" : "mine"}
        hasMine={livePlan !== null}
        onChange={switchSource}
        labels={{ sampleNote: "Showing the sample college fest and sample paperwork. Try it with your own event.", mineNote: "Showing your own plan.", useMine: "Use my plan", useSample: "Back to sample data", tryReal: "Plan a real event" }}
      />
      <p className="sr-only" aria-live="polite">
        {high} serious plan problem(s). Data quality {checks.dq.score} of 100. {queue.length} open task(s).
      </p>

      <h2 className="mt-8 text-lg font-semibold text-ivory">Is the plan sound?</h2>
      <div className="mt-3 grid items-start gap-4 md:grid-cols-2">
        <Tool n={1} title="Plan feasibility validator" tag={`${checks.feas.length} finding(s)`} open>
          <p className="text-muted-ink">Clashes in one space, one person in two places, tasks due before what they need, work after the event, venue too small, budget that does not add up.</p>
          {checks.feas.length === 0 ? <Empty>Nothing impossible found.</Empty> : (
            <ul className="space-y-2">
              {checks.feas.map((f) => (
                <li key={f.id} className="flex gap-2"><Chip level={f.level} /><span>{f.message} <span className="text-muted-ink">{f.fix}</span></span></li>
              ))}
            </ul>
          )}
        </Tool>

        <Tool n={2} title="Data quality monitor" tag={`${checks.dq.score}/100`} open>
          <Meter pct={checks.dq.score} label="Data quality" />
          {checks.dq.issues.length === 0 ? <Empty>No missing or conflicting facts.</Empty> : (
            <ul className="space-y-2">
              {checks.dq.issues.map((i) => (
                <li key={i.id} className="flex gap-2"><Chip level={i.level} /><span><b>{i.field}:</b> {i.message}</span></li>
              ))}
            </ul>
          )}
        </Tool>

        <Tool n={3} title="Assumption auditor" tag={`${verified.size}/${checks.assume.length} confirmed`}>
          <p className="text-muted-ink">What the plan takes for granted. Tick each one once someone has confirmed it.</p>
          <ul className="space-y-2">
            {checks.assume.map((a) => (
              <li key={a.id}>
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1" checked={verified.has(a.id)} onChange={() => setVerified((v) => toggle(v, a.id))} />
                  <span className={verified.has(a.id) ? "text-muted-ink line-through" : ""}>
                    {a.text} <span className="block text-xs text-muted-ink">Ask: {a.ask}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </Tool>

        <Tool n={4} title="Risk-based contingency" tag={`${checks.cont.recommendedPct}% suggested`}>
          <p>
            The plan holds <b>{checks.cont.currentPct}%</b> ({formatINR(plan.budget.contingency)}). Its risks suggest <b>{checks.cont.recommendedPct}%</b> ({formatINR(checks.cont.recommended)}).{" "}
            {checks.cont.recommendedPct > checks.cont.currentPct + 0.5 ? "Move money from the lowest-priority lines into the reserve." : "The reserve is enough for these risks."}
          </p>
          <table className="w-full text-sm">
            <caption className="sr-only">How the suggested reserve is built</caption>
            <thead><tr><th scope="col" className="py-1 text-left font-medium text-muted-ink">Reason</th><th scope="col" className="py-1 text-right font-medium text-muted-ink">Adds</th></tr></thead>
            <tbody>
              {checks.cont.parts.map((p) => (
                <tr key={p.label} className="border-t border-border"><th scope="row" className="py-1 pr-2 text-left font-normal">{p.label}</th><td className="py-1 text-right font-mono">{p.pct}%</td></tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-ink">3% base, plus likelihood × severity ÷ 25 × 4% per risk, plus 2% outdoors and 1% per extra day; 3–20%.</p>
        </Tool>
      </div>

      <h2 className="mt-8 text-lg font-semibold text-ivory">Team and coordination</h2>
      <div className="mt-3 grid items-start gap-4 md:grid-cols-2">
        <Tool n={5} title="Priority reminders and bottlenecks" tag={`${queue.length} open`} open>
          <label className={lbl} htmlFor="ops-today">Today</label>
          <input id="ops-today" type="date" className={field} value={today} onChange={(e) => setToday(e.target.value || todayYmd())} />
          <p className="text-muted-ink">Ranked by deadline, how many tasks wait on it, the critical path and priority. Send these reminders first; tick a task when it is done.</p>
          <ol className="space-y-2">
            {queue.slice(0, 8).map((r) => (
              <li key={r.task.id}>
                <label className="flex items-start gap-2">
                  <input type="checkbox" className="mt-1" checked={false} onChange={() => setDone((d) => toggle(d, r.task.id))} aria-label={`Mark done: ${r.task.title}`} />
                  <Chip level={TIER_LEVEL[r.tier]}>{r.tier}</Chip>
                  <span>{r.task.title} <span className="block text-xs text-muted-ink">{r.task.ownerRole} · {r.why}</span></span>
                </label>
              </li>
            ))}
          </ol>
          {done.size > 0 && <button type="button" className="text-sm underline" onClick={() => setDone(new Set())}>Undo {done.size} done</button>}
        </Tool>

        <Tool n={6} title="Department briefings" tag="ready to send">
          <label className={lbl} htmlFor="ops-role">Department</label>
          <select id="ops-role" className={field} value={brief?.role ?? ""} onChange={(e) => setRole(e.target.value)}>
            {checks.briefs.map((b) => <option key={b.role} value={b.role}>{b.role} ({b.items.length + b.tasks.length})</option>)}
          </select>
          {brief && (
            <>
              <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 font-sans text-sm">{brief.text}</pre>
              <CopyButton text={brief.text} label="Copy briefing" />
            </>
          )}
        </Tool>

        <Tool n={7} title="Change impact: who needs to know" tag="notify only who is affected">
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className={lbl} htmlFor="ops-move">Item to move</label>
              <select id="ops-move" className={field} value={moving?.id ?? ""} onChange={(e) => { setMoveId(e.target.value); setMoveTo(""); }}>
                {plan.schedule.map((s) => <option key={s.id} value={s.id}>{s.start} {s.title}</option>)}
              </select>
            </div>
            <div>
              <label className={lbl} htmlFor="ops-to">New start</label>
              <input id="ops-to" type="time" className={field} value={moveTo || moving?.start || ""} onChange={(e) => setMoveTo(e.target.value)} />
            </div>
          </div>
          {impact && (
            <div aria-live="polite" className="space-y-2">
              <p>New slot <b>{impact.newStart}–{impact.newEnd}</b> in {impact.item.space}.</p>
              {impact.clashes.length ? (
                <ul>{impact.clashes.map((c) => <li key={c.title} className="flex gap-2"><Chip level="high">clash</Chip><span>{c.title} ({c.reason})</span></li>)}</ul>
              ) : <p className="text-[#2FB67C]">No new clashes.</p>}
              <p className="font-medium">Tell:</p>
              <ul className="list-disc pl-5">
                {impact.notify.map((n) => <li key={n.who}><b>{n.who}</b>: {n.why}</li>)}
                {impact.guestsNotice && <li><b>Guests</b>: it is on the public programme</li>}
              </ul>
            </div>
          )}
        </Tool>
      </div>

      <Paperwork plan={plan} sample={sample} />
      <WrapUp plan={plan} today={today} done={done} />

      <p className="mt-8 text-sm text-ivory/80">
        More tools: the <Link className="underline" href="/suite">Event Intelligence Suite</Link> (readiness, vendors, concierge, reports) and the <Link className="underline" href="/lab">Data Lab</Link> (32 forecasting and risk models).
      </p>
    </div>
  );
}
