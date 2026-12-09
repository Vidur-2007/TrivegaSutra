"use client";

/** Suite tools 20–24: after the event. Remounted when the data source changes, so actuals never carry over. */
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Plan, Playbook } from "@/lib/contracts";
import * as I from "@/lib/intel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DayTimeline } from "./SuiteExtras";
import { Hint, Section, Tool, fieldLabel, num, signedPct } from "./ui";

const ACTUAL_FIELDS = [
  ["spend", "Actual spend (₹)"],
  ["attendance", "Actual attendance"],
  ["startDelayMin", "Start delay (min)"],
  ["leftoverPortions", "Leftover portions"],
] as const;

function download(text: string, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  a.download = filename;
  a.click();
}

/** `lessons` are the Event DNA lessons from tool 18, carried into the report. */
export function AfterTools({ plan, pb, lessons }: { plan: Plan; pb: Playbook; lessons: string[] }) {
  const [actual, setActual] = useState<I.Actuals>({});
  const green = useMemo(() => I.sustainability(plan, pb), [plan, pb]);
  const rows = I.actualVsPlanned(plan, actual);
  const report = I.eventReport(plan, actual, lessons);

  return (
    <Section title="After the event">
      <Tool n={20} title="Actual vs planned" tag="your data">
        <div className="grid grid-cols-2 gap-2">
          {ACTUAL_FIELDS.map(([k, label]) => (
            <div key={k}>
              <label className={fieldLabel} htmlFor={`sx-${k}`}>{label}</label>
              <Input id={`sx-${k}`} type="number" value={actual[k] ?? ""} onChange={(e) => setActual((a) => ({ ...a, [k]: e.target.value === "" ? undefined : num(e.target.value) }))} className="h-10" />
            </div>
          ))}
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-left">
              <th scope="col">Metric</th>
              <th scope="col">Planned</th>
              <th scope="col">Actual</th>
              <th scope="col">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.metric} className="border-t border-border">
                <th scope="row" className="text-left font-normal">{r.metric}</th>
                <td className="font-mono">{r.fmt(r.planned)}</td>
                <td className="font-mono">{r.actual === undefined ? "—" : r.fmt(r.actual)}</td>
                <td className="font-mono">{signedPct(r.deltaPct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Tool>

      <Tool n={21} title="Event report generator">
        <Button variant="outline" className="h-10" onClick={() => download(report, "event-report.md")}>
          Download report (.md)
        </Button>
        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs">{report}</pre>
      </Tool>

      <Tool n={22} title="Carbon and sustainability">
        <ul>
          {green.map((g) => (
            <li key={g.label}>
              <b>{g.label}:</b> {g.value}. {g.tip}
            </li>
          ))}
        </ul>
        <Hint>From the plan&apos;s quantities. CO₂ figures need emission factors we have not sourced, so none are shown.</Hint>
      </Tool>

      <Tool n={23} title="Event replay: the day, planned vs actual">
        <DayTimeline plan={plan} />
        <Hint>
          The Agent Room replays the planning run step by step, and each recovery on <Link className="underline" href="/live">/live</Link> is kept as a new plan version with its diff.
        </Hint>
      </Tool>

      <Tool n={24} title="Recovery from disruptions" tag="see /live">
        <p>Covered by live recovery (11): impact graph, validated options, approval and owner notices.</p>
      </Tool>
    </Section>
  );
}
