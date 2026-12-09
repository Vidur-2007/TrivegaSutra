"use client";

import { useState } from "react";
import type { Plan } from "@/lib/contracts";
import * as O from "@/lib/ops";
import { todayYmd } from "@/lib/client/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useDecisions } from "./decisionStore";
import { SAMPLE_CONTRACT, SAMPLE_MEETING, SAMPLE_MESSAGES } from "./samples";
import { Chip, Empty, Tool, lbl } from "./ui";

/** A paste box that starts with sample text and can be cleared for the organiser's own. */
function Paste({ id, label, value, onChange, rows = 6 }: { id: string; label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <div>
      <div className="flex items-end justify-between gap-2">
        <label className={lbl} htmlFor={id}>{label}</label>
        {value && <button type="button" className="mb-1 text-xs underline" onClick={() => onChange("")}>Clear to paste your own</button>}
      </div>
      <Textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** Contract obligations and risks, meeting notes to actions, conflicting messages. */
export function Paperwork({ plan, sample }: { plan: Plan; sample: boolean }) {
  const [contract, setContract] = useState(SAMPLE_CONTRACT);
  const [kept, setKept] = useState<Set<string>>(new Set());
  const [notes, setNotes] = useState(SAMPLE_MEETING);
  const [msgs, setMsgs] = useState(SAMPLE_MESSAGES);
  const [logged, setLogged] = useState(0);
  const addDecision = useDecisions((s) => s.add);

  const c = O.readContract(contract);
  const roles = [...new Set([...plan.schedule.map((s) => s.ownerRole), ...plan.checklist.map((t) => t.ownerRole)])];
  const m = O.meetingToActions(notes, roles);
  const conflicts = O.findConflicts(plan, msgs);

  return (
    <>
      <h2 className="mt-8 text-lg font-semibold text-ivory">Paperwork and messages</h2>
      {sample && <p className="mt-1 text-sm text-ivory/80">The boxes start with sample text written for the sample fest. Clear them and paste your own.</p>}
      <div className="mt-3 grid items-start gap-4 md:grid-cols-2">
        <Tool n={8} title="Contract obligations and risky clauses" tag="review aid, not legal advice" open>
          <Paste id="ops-contract" label="Vendor contract or quote terms" value={contract} onChange={(v) => { setContract(v); setKept(new Set()); }} />
          {c.obligations.length > 0 && (
            <>
              <p className="font-medium">What the vendor promised ({kept.size}/{c.obligations.length} checked on the day)</p>
              <ul className="space-y-1">
                {c.obligations.map((o) => (
                  <li key={o.id}>
                    <label className="flex items-start gap-2">
                      <input type="checkbox" className="mt-1" checked={kept.has(o.id)} onChange={() => setKept((k) => { const n = new Set(k); if (n.has(o.id)) n.delete(o.id); else n.add(o.id); return n; })} />
                      <span>{o.text}{(o.time || o.quantity) && <span className="block text-xs text-muted-ink">{[o.time && `by ${o.time}`, o.quantity].filter(Boolean).join(" · ")}</span>}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
          {c.risks.length > 0 && (
            <>
              <p className="font-medium">Clauses to question</p>
              <ul className="space-y-2">
                {c.risks.map((r, i) => (
                  <li key={i} className="flex gap-2"><Chip level={r.level} /><span><b>{r.kind}:</b> “{r.text}” <span className="text-muted-ink">{r.why}</span></span></li>
                ))}
              </ul>
            </>
          )}
          {c.gaps.length > 0 && (
            <>
              <p className="font-medium">Missing from the contract</p>
              <ul className="list-disc pl-5">{c.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
            </>
          )}
          {!contract.trim() && <Empty>Paste a contract to see its promises and risks.</Empty>}
        </Tool>

        <Tool n={9} title="Meeting notes to actions" open>
          <Paste id="ops-notes" label="Meeting notes or transcript" value={notes} onChange={(v) => { setNotes(v); setLogged(0); }} />
          {m.decisions.length > 0 && (
            <div>
              <p className="font-medium">Decisions</p>
              <ul className="list-disc pl-5">{m.decisions.map((d) => <li key={d}>{d}</li>)}</ul>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2"
                disabled={logged > 0}
                onClick={() => {
                  for (const d of m.decisions) addDecision(plan.id, { date: todayYmd(), what: d, why: "From meeting notes", outcome: "pending" });
                  setLogged(m.decisions.length);
                }}
              >
                {logged ? `Added ${logged} to the decision log` : "Add to the decision log"}
              </Button>
            </div>
          )}
          {m.actions.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">Action items</caption>
                <thead><tr>{["Action", "Owner", "Due"].map((h) => <th key={h} scope="col" className="py-1 pr-2 text-left font-medium text-muted-ink">{h}</th>)}</tr></thead>
                <tbody>
                  {m.actions.map((a) => (
                    <tr key={a.text} className="border-t border-border align-top">
                      <th scope="row" className="py-1 pr-2 text-left font-normal">{a.text}</th>
                      <td className="py-1 pr-2">{a.owner ?? <Chip level="medium">no owner</Chip>}</td>
                      <td className="py-1 pr-2">{a.due ?? <Chip level="low">no date</Chip>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {m.questions.length > 0 && (
            <div>
              <p className="font-medium">Still open</p>
              <ul className="list-disc pl-5">{m.questions.map((q) => <li key={q}>{q}</li>)}</ul>
            </div>
          )}
        </Tool>

        <Tool n={10} title="Conflicting instructions detector" tag={`${conflicts.length} conflict(s)`} open>
          <Paste id="ops-msgs" label="Messages, emails, notices (one per line)" value={msgs} onChange={setMsgs} />
          {conflicts.length === 0 ? <Empty>No times that disagree with the plan or with each other.</Empty> : (
            <ul className="space-y-2" aria-live="polite">
              {conflicts.map((x, i) => (
                <li key={i} className="flex gap-2"><Chip level={x.level} /><span>“{x.line}” says <b>{x.says}</b>. <span className="text-muted-ink">{x.plan}</span></span></li>
              ))}
            </ul>
          )}
        </Tool>
      </div>
    </>
  );
}
