"use client";

/** Suite tools 16–19: agents and knowledge. */
import Link from "next/link";
import { useState } from "react";
import type { Plan } from "@/lib/contracts";
import * as I from "@/lib/intel";
import { Textarea } from "@/components/ui/textarea";
import { HistoryLessons, VendorEmails } from "./SuiteExtras";
import { Hint, Section, Tool, fieldLabel, selectClass } from "./ui";

/** `past` (Event DNA notes) is held by the page, because the after-event report uses its lessons too. */
export function KnowledgeTools({ plan, past, onPast }: { plan: Plan; past: string; onPast: (notes: string) => void }) {
  const [entity, setEntity] = useState("");
  const lessons = I.eventDNA(past);

  return (
    <Section title="Agents and knowledge">
      <Tool n={16} title="Agent debate timeline">
        <ol className="space-y-1">
          {plan.reviews.map((r) => (
            <li key={r.round}>
              <b>Round {r.round}</b> · health {r.healthScore} · Devil&apos;s Advocate raised {r.objections.length}
              {r.objections.length ? `: ${r.objections.map((o) => `${o.title ?? o.checkId} (${o.status})`).join("; ")}` : ""}
            </li>
          ))}
        </ol>
        <Hint>
          Full charts in <Link className="underline" href="/insights">Insights</Link>.
        </Hint>
      </Tool>

      <Tool n={17} title="Event memory graph">
        <label className={fieldLabel} htmlFor="sx-ent">Pick a task or programme item</label>
        <select id="sx-ent" value={entity} onChange={(e) => setEntity(e.target.value)} className={selectClass}>
          <option value="">—</option>
          {plan.schedule.map((s) => (
            <option key={s.id} value={s.id}>Programme: {s.title}</option>
          ))}
          {plan.checklist.map((t) => (
            <option key={t.id} value={t.id}>Task: {t.title}</option>
          ))}
        </select>
        {entity && (
          <ul className="list-disc pl-5">
            {I.relatedEntities(plan, entity).map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
      </Tool>

      <Tool n={18} title="Event DNA: learn from past events" tag="paste notes">
        <Textarea aria-label="Notes from a past event" placeholder="e.g. Registration took 20 minutes; food ran out at 2 pm" value={past} onChange={(e) => onPast(e.target.value)} rows={3} />
        {lessons.map((d) => (
          <p key={d.issue}>
            ⚠ <b>{d.issue}</b> → {d.fix}
          </p>
        ))}
        <Hint>Pattern-matched lessons from your notes.</Hint>
        <HistoryLessons />
      </Tool>

      <Tool n={19} title="Research, tools and integrations">
        <ul className="list-disc pl-5">
          <li>Research: the plan already checks the real Open-Meteo forecast for outdoor events and retrieves playbooks and guides with sources.</li>
          <li>Tools: calendar (.ics), spreadsheet (CSV), PDF and WhatsApp share are built in, and vendor emails below. You send every email yourself; nothing is sent or booked automatically.</li>
        </ul>
        <VendorEmails plan={plan} />
      </Tool>
    </Section>
  );
}
