"use client";

import { useState } from "react";
import type { Plan } from "@/lib/contracts";
import * as O from "@/lib/ops";
import { todayYmd } from "@/lib/client/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDecisionLog, useDecisions } from "./decisionStore";
import { SAMPLE_SPONSORS } from "./samples";
import { CopyButton, Empty, Meter, Tool, field, lbl } from "./ui";

const OUTCOMES: O.Decision["outcome"][] = ["pending", "worked", "did not work"];

/** Sponsor deliverables, the decision log and the handover report. */
export function WrapUp({ plan, today, done }: { plan: Plan; today: string; done: Set<string> }) {
  const [sponsorText, setSponsorText] = useState(SAMPLE_SPONSORS);
  const [delivered, setDelivered] = useState<Set<string>>(new Set());
  const [what, setWhat] = useState("");
  const [why, setWhy] = useState("");
  const log = useDecisionLog(plan.id);
  const { add, setOutcome, remove } = useDecisions();

  const deals = O.parseSponsors(sponsorText);
  const sp = O.sponsorStatus(deals, delivered);
  const stats = O.decisionStats(log);
  const report = O.handoverReport(plan, today, done, log);

  const download = () => {
    const url = URL.createObjectURL(new Blob([report], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `handover-${plan.input.date}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <h2 className="mt-8 text-lg font-semibold text-ivory">Promises, decisions and handover</h2>
      <div className="mt-3 grid items-start gap-4 md:grid-cols-2">
        <Tool n={11} title="Sponsor fulfilment monitor" tag={`${sp.owed} owed`} open>
          <label className={lbl} htmlFor="ops-sponsors">One sponsor per line: “Name: benefit; benefit”</label>
          <Textarea id="ops-sponsors" rows={4} value={sponsorText} onChange={(e) => { setSponsorText(e.target.value); setDelivered(new Set()); }} />
          {deals.length === 0 ? <Empty>Add sponsors to track what each was promised.</Empty> : (
            <>
              <Meter pct={sp.pct} label="Delivered" />
              {deals.map((d) => (
                <fieldset key={d.sponsor} className="rounded-md border border-border p-2">
                  <legend className="px-1 font-medium">{d.sponsor}</legend>
                  {d.benefits.map((b) => (
                    <label key={b.id} className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={delivered.has(b.id)} onChange={() => setDelivered((s) => { const n = new Set(s); if (n.has(b.id)) n.delete(b.id); else n.add(b.id); return n; })} />
                      <span className={delivered.has(b.id) ? "text-muted-ink line-through" : ""}>{b.text}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
              {sp.owed > 0 && <p className="text-sm">Still owed: {sp.rows.flatMap((r) => r.owed.map((b) => `${r.sponsor}: ${b.text}`)).join("; ")}.</p>}
            </>
          )}
        </Tool>

        <Tool n={12} title="Decision log and recommendation tracker" tag={stats.hitRate === null ? `${stats.total} logged` : `${stats.hitRate}% worked`} open>
          <p className="text-muted-ink">Write down big decisions and why. After the event, mark how each turned out, so the next team knows what worked. Saved on this device only.</p>
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!what.trim()) return;
              add(plan.id, { date: todayYmd(), what: what.trim(), why: why.trim(), outcome: "pending" });
              setWhat("");
              setWhy("");
            }}
          >
            <div><label className={lbl} htmlFor="ops-what">Decision</label><Input id="ops-what" value={what} onChange={(e) => setWhat(e.target.value)} placeholder="Chose Caterer B" /></div>
            <div><label className={lbl} htmlFor="ops-why">Why</label><Input id="ops-why" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="97% on-time record" /></div>
            <Button type="submit" size="sm" disabled={!what.trim()}>Log decision</Button>
          </form>
          {log.length === 0 ? <Empty>No decisions logged for this plan yet.</Empty> : (
            <ul className="space-y-2">
              {log.map((d) => (
                <li key={d.id} className="rounded-md border border-border p-2">
                  <p><b>{d.what}</b>{d.why && <span className="text-muted-ink">, because {d.why}</span>} <span className="text-xs text-muted-ink">({d.date})</span></p>
                  <div className="mt-1 flex items-center gap-2">
                    <label className="sr-only" htmlFor={`out-${d.id}`}>Outcome of {d.what}</label>
                    <select id={`out-${d.id}`} className={`${field} w-auto`} value={d.outcome} onChange={(e) => setOutcome(plan.id, d.id, e.target.value as O.Decision["outcome"])}>
                      {OUTCOMES.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                    <button type="button" className="text-xs underline" onClick={() => remove(plan.id, d.id)}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Tool>

        <Tool n={13} title="Handover report" tag="Markdown">
          <p className="text-muted-ink">Everything a new organiser needs: status, open tasks, owners, vendors, risks, assumptions and decisions.</p>
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-3 font-sans text-sm">{report}</pre>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={download}>Download .md</Button>
            <CopyButton text={report} label="Copy report" />
          </div>
        </Tool>
      </div>
    </>
  );
}
