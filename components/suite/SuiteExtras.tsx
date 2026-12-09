"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Plan } from "@/lib/contracts";
import * as I from "@/lib/intel";
import { formatINR } from "@/lib/client/format";
import { planLabel, useSavedPlans } from "@/lib/client/history";
import { companionIcs, dayDrift, guestList, learnFromHistory, normaliseCode, paretoFront, parseQuote, vendorEmail } from "@/lib/client/suiteTools";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const lbl = "mb-1 block text-sm font-medium text-ink";
const select = "h-10 w-full rounded-md border border-input bg-background px-2";
const note = "text-xs text-muted-ink";

function download(name: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const SHORT: Record<string, string> = { cost: "Cost", time: "Schedule", risk: "Risk", a11y: "Access", budget: "Budget" };

/** 05: this plan against the other plans saved on this device, with the Pareto front marked. */
export function ParetoCompare({ plan, weights }: { plan: Plan; weights: Record<string, number> }) {
  const saved = useSavedPlans();
  const rows = useMemo(() => {
    const plans = [plan, ...saved.map((s) => s.plan).filter((p) => p.id !== plan.id)];
    return plans.map((p) => ({ plan: p, obj: I.objectives(p, weights) }));
  }, [plan, saved, weights]);
  const front = paretoFront(rows.map((r) => ({ id: r.plan.id, scores: r.obj.goals.map((g) => g.score) })));
  const name = (id: string) => (id === plan.id ? "This plan" : planLabel(rows.find((r) => r.plan.id === id)!.plan));

  if (rows.length < 2)
    return <p className={note}>To compare plans, finish more plans on /plan. Each finished plan is saved in this browser (up to 6), and they appear here on a Pareto table.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <caption className="mb-1 text-left text-sm font-medium">Compare with plans saved on this device</caption>
        <thead>
          <tr className="text-left">
            <th scope="col">Plan</th>
            {rows[0].obj.goals.map((g) => <th key={g.key} scope="col" className="text-right" title={g.label}>{SHORT[g.key] ?? g.label}</th>)}
            <th scope="col" className="text-right">Weighted</th>
            <th scope="col">Trade-off</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.plan.id} className="border-t border-border">
              <th scope="row" className="text-left font-normal">{r.plan.id === plan.id ? <b>This plan</b> : planLabel(r.plan)}</th>
              {r.obj.goals.map((g) => <td key={g.key} className="text-right font-mono">{g.score}</td>)}
              <td className="text-right font-mono">{r.obj.total}</td>
              <td>{front[r.plan.id] === null ? "✓ On the front" : `Beaten by ${name(front[r.plan.id]!)}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={note}>A plan is on the Pareto front when no other plan is at least as good on every goal and better on one.</p>
    </div>
  );
}

/** 10: reads the amount and category from a pasted quotation or WhatsApp message. */
export function QuoteReader({ categories, onUse }: { categories: string[]; onUse: (category: string | null, amount: number) => void }) {
  const [text, setText] = useState("");
  const q = text.trim() ? parseQuote(text, categories) : null;
  return (
    <div className="space-y-2">
      <Textarea aria-label="Paste a quotation or WhatsApp message" placeholder="Paste a quotation, e.g. Veg lunch buffet ₹350 per plate for 500 guests" value={text} onChange={(e) => setText(e.target.value)} rows={3} />
      {q && (
        <p aria-live="polite">
          {q.amount === null ? "No amount found in the message." : <>Read <b>{formatINR(q.amount)}</b>{q.category ? <> for <b>{q.category}</b></> : ""} ({q.basis}).</>}{" "}
          {q.amount !== null && <Button variant="outline" className="ml-1 h-9" onClick={() => onUse(q.category, q.amount!)}>Use this quote</Button>}
        </p>
      )}
    </div>
  );
}

/** 13: a personal calendar for one space with a reminder before each item. */
export function CompanionReminders({ plan }: { plan: Plan }) {
  const spaces = [...new Set(plan.schedule.filter((s) => s.kind !== "setup" && s.kind !== "teardown").map((s) => s.space))];
  const [space, setSpace] = useState(spaces[0] ?? "");
  const [mins, setMins] = useState(15);
  if (!spaces.length) return null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-end gap-2">
      <div><label className={lbl} htmlFor="sx-comp-space">Space</label><select id="sx-comp-space" className={select} value={space} onChange={(e) => setSpace(e.target.value)}>{spaces.map((s) => <option key={s}>{s}</option>)}</select></div>
      <div><label className={lbl} htmlFor="sx-comp-min">Remind (min)</label><Input id="sx-comp-min" type="number" min={0} max={240} value={mins} onChange={(e) => setMins(Math.min(240, Math.max(0, Number(e.target.value) || 0)))} className="h-10" /></div>
      <Button variant="outline" className="h-10" onClick={() => download(`${space.replace(/\W+/g, "-").toLowerCase() || "programme"}.ics`, companionIcs(plan, space, mins, new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z"), "text/calendar")}>Download reminders (.ics)</Button>
    </div>
  );
}

const noSubscribe = () => () => {};

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** 15: guest codes, check-in by typing or scanning, and live arrival counts. */
export function CheckInDesk({ plan }: { plan: Plan }) {
  const [names, setNames] = useState("");
  const [code, setCode] = useState("");
  const [arrived, setArrived] = useState<Record<string, number>>({});
  const [msg, setMsg] = useState("");
  const [scanning, setScanning] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const guests = useMemo(() => guestList(plan.id, names), [plan.id, names]);
  const byCode = useMemo(() => new Map(guests.map((g) => [g.code, g])), [guests]);

  const canScan = useSyncExternalStore(noSubscribe, () => "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia, () => false);

  const checkIn = (raw: string) => {
    const c = normaliseCode(raw);
    const g = byCode.get(c);
    if (!g) return setMsg(`✗ ${c} is not on the guest list.`);
    if (arrived[c]) return setMsg(`⚠ ${g.name} already checked in.`);
    setArrived((a) => ({ ...a, [c]: Date.now() }));
    setMsg(`✓ ${g.name} checked in.`);
    setCode("");
  };
  const checkInRef = useRef(checkIn);
  useEffect(() => {
    checkInRef.current = checkIn;
  });

  useEffect(() => {
    if (!scanning) return;
    let stop = false;
    let stream: MediaStream | null = null;
    const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = new Ctor({ formats: ["qr_code", "code_128"] });
    let lastValue = "";
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (stop || !video.current) return;
        video.current.srcObject = stream;
        await video.current.play();
        while (!stop) {
          const found = await detector.detect(video.current).catch(() => []);
          const v = found[0]?.rawValue;
          if (v && v !== lastValue) {
            lastValue = v;
            checkInRef.current(v);
          }
          await new Promise((r) => setTimeout(r, 400));
        }
      } catch {
        setMsg("The camera could not be opened. Type the code instead.");
        setScanning(false);
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

  const count = Object.keys(arrived).length;
  const minutes = count > 1 ? (Math.max(...Object.values(arrived)) - Math.min(...Object.values(arrived))) / 60000 : 0;
  return (
    <div className="space-y-2">
      <Textarea aria-label="Guest list, one name per line" placeholder={"Guest list, one name per line\nAsha Rao\nRavi Kumar"} value={names} onChange={(e) => setNames(e.target.value)} rows={3} />
      {guests.length > 0 && (
        <>
          <Button variant="outline" className="h-9" onClick={() => download("guest-codes.csv", "﻿Name,Code\r\n" + guests.map((g) => `"${g.name.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}",${g.code}`).join("\r\n"), "text/csv")}>Download guest codes (.csv)</Button>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) checkIn(code); }}>
            <label htmlFor="sx-code" className="sr-only">Guest code</label>
            <Input id="sx-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="TV-XXXXXX" autoComplete="off" className="h-10 font-mono" />
            <Button type="submit" className="h-10">Check in</Button>
            {canScan && <Button type="button" variant="outline" className="h-10" aria-pressed={scanning} onClick={() => setScanning((s) => !s)}>{scanning ? "Stop camera" : "Scan"}</Button>}
          </form>
          {scanning && <video ref={video} className="w-full max-w-xs rounded" muted playsInline aria-label="Camera preview for scanning guest codes" />}
          <p aria-live="polite">{msg}</p>
          <p><b className="font-mono">{count}</b> of {guests.length} arrived{minutes > 0 ? ` · about ${Math.round(count / minutes)} per minute` : ""}.</p>
        </>
      )}
      <p className={note}>Codes are made from the plan and the name, so the same list always gives the same codes. Put them in a QR or barcode with any generator for the invitations. A USB scanner types the code into the box; the camera Scan button appears where the browser can read codes (Chrome on Android). The list stays in this page.</p>
    </div>
  );
}

/** 18: patterns across the plans finished on this device. */
export function HistoryLessons() {
  const saved = useSavedPlans();
  if (saved.length < 2) return <p className={note}>Learning across events starts when two or more plans are finished on this device (saved in this browser, up to 6). {saved.length === 1 ? "One plan saved so far." : ""}</p>;
  const l = learnFromHistory(saved.map((s) => s.plan));
  return (
    <div className="space-y-1">
      <p className="font-medium">From {l.count} plans saved on this device</p>
      <ul className="list-disc pl-5">
        {l.byType.map((t) => <li key={t.type}>{t.type.replace(/_/g, " ")} ({t.events}): {formatINR(t.avgPerGuest)} per guest, contingency {t.avgContingencyPct} %, health {t.avgHealth}</li>)}
        {l.topShares.map((s) => <li key={s.category}>{s.category} takes {s.avgPct} % of the budget on average</li>)}
      </ul>
      {l.recurring.length > 0 && <p>Raised again and again by the Devil&apos;s Advocate: {l.recurring.map((r) => `${r.title} (${r.times} plans)`).join("; ")}.</p>}
    </div>
  );
}

/** 19: request-for-quotation emails, opened in the organiser's own mail app to review and send. */
export function VendorEmails({ plan }: { plan: Plan }) {
  const [id, setId] = useState(plan.budget.lines[0]?.id ?? "");
  const line = plan.budget.lines.find((l) => l.id === id) ?? plan.budget.lines[0];
  if (!line) return null;
  const e = vendorEmail(plan, line);
  return (
    <div className="space-y-2">
      <label className={lbl} htmlFor="sx-mail">Ask a vendor for a quotation</label>
      <select id="sx-mail" className={select} value={line.id} onChange={(ev) => setId(ev.target.value)}>{plan.budget.lines.map((l) => <option key={l.id} value={l.id}>{l.category}</option>)}</select>
      <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 text-xs">{`Subject: ${e.subject}\n\n${e.body}`}</pre>
      <div className="flex flex-wrap gap-2">
        <Button asChild className="h-10"><a href={e.href}>Open in my email app</a></Button>
        <Button variant="outline" className="h-10" onClick={() => void navigator.clipboard?.writeText(`${e.subject}\n\n${e.body}`)}>Copy</Button>
      </div>
    </div>
  );
}

/** 23: actual start times on the day against the plan, with the projected finish. */
export function DayTimeline({ plan }: { plan: Plan }) {
  const days = [...new Set(plan.schedule.map((s) => s.day))].sort((a, b) => a - b);
  const [day, setDay] = useState(days[0] ?? 1);
  const [actual, setActual] = useState<Record<string, string>>({});
  const items = plan.schedule.filter((s) => s.day === day);
  const d = dayDrift(items, actual);
  return (
    <div className="space-y-2">
      {days.length > 1 && <div><label className={lbl} htmlFor="sx-day">Day</label><select id="sx-day" className={select} value={day} onChange={(e) => setDay(Number(e.target.value))}>{days.map((x) => <option key={x} value={x}>Day {x}</option>)}</select></div>}
      <div className="max-h-64 overflow-auto">
        <table className="w-full text-xs">
          <thead><tr className="text-left"><th scope="col">Item</th><th scope="col">Planned</th><th scope="col">Actual start</th><th scope="col" className="text-right">Drift</th></tr></thead>
          <tbody>
            {d.rows.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <th scope="row" className="text-left font-normal">{r.title}</th>
                <td className="font-mono">{r.planned}</td>
                <td><input type="time" aria-label={`Actual start of ${r.title}`} className="bg-transparent font-mono" value={actual[r.id] ?? ""} onChange={(e) => setActual((a) => ({ ...a, [r.id]: e.target.value }))} /></td>
                <td className={`text-right font-mono ${r.driftMin !== null && r.driftMin > 5 ? "text-[#B4282D]" : ""}`}>{r.driftMin === null ? "—" : `${r.driftMin > 0 ? "+" : ""}${r.driftMin} min`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p aria-live="polite">
        {d.recorded === 0 ? "Enter actual start times as the day runs." : <>{d.late} of {d.recorded} recorded items started more than 5 minutes late. Running {d.currentDrift > 0 ? `${d.currentDrift} min behind` : d.currentDrift < 0 ? `${-d.currentDrift} min ahead` : "on time"}; projected finish <b className="font-mono">{d.projectedEnd}</b> (planned {d.plannedEnd}).</>}
      </p>
    </div>
  );
}
