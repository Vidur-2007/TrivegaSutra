"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CalendarPlus, ClipboardCopy, FileDown, Printer, Square, Volume2 } from "lucide-react";
import type { Language, Plan } from "@/lib/contracts";
import { toCsv, toIcs } from "@/lib/engine/export";
import { useLang, useT, type TFn } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/client/format";
import { planText } from "@/lib/client/planText";
import { currentSectionText, speak, speechSupported, stopSpeaking } from "@/lib/a11y/speech";

const slug = (p: Plan) => (p.input.title || p.input.eventType).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "plan";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Plain-text summary for messaging apps: when, who, money, status, next tasks. */
export function planSummary(plan: Plan, lang: Language, t: TFn): string {
  const i = plan.input;
  const title = i.title || i.customType || i.eventType.replace(/_/g, " ");
  const next = [...plan.checklist]
    .filter((x) => x.status !== "done")
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"))
    .slice(0, 3)
    .map((x) => `• ${planText(plan, lang, `checklist.${x.id}.title`, x.title)}${x.dueDate ? ` (${formatDate(x.dueDate, lang, { day: "numeric", month: "short" })})` : ""}`);
  return [
    title,
    t("summary.when", { date: formatDate(i.date, lang), start: i.startTime, end: i.endTime }),
    t("summary.people", { n: i.guests, budget: formatINR(i.budget), total: formatINR(plan.budget.total) }),
    `${t(`status.${plan.status}`)} · ${t("plan.version", { v: plan.version, score: plan.healthScore })}`,
    next.length ? `${t("summary.next")}\n${next.join("\n")}` : "",
    "— TRIVEGA SUTRA",
  ]
    .filter(Boolean)
    .join("\n");
}

export function ExportBar({ plan }: { plan: Plan }) {
  const t = useT();
  const [lang] = useLang();
  const [reading, setReading] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);
  useEffect(() => {
    // Feature detection must wait for the browser; this runs once after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanSpeak(speechSupported());
    return () => stopSpeaking();
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(planSummary(plan, lang, t));
      toast.success(t("export.copied"));
    } catch {
      toast.error(t("export.copyFailed"));
    }
  };
  const read = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    if (speak(currentSectionText(), lang, () => setReading(false))) setReading(true);
    else toast.info(t("a11y.read.unsupported"));
  };

  const btn = "tap pill inline-flex items-center gap-2 border border-paper-border bg-ivory px-3 text-sm font-medium text-ink hover:border-ink";
  return (
    <div role="toolbar" aria-label={t("export.title")} className="no-print flex flex-wrap gap-2">
      <button type="button" className={btn} onClick={() => window.print()}>
        <Printer aria-hidden className="size-4" />
        {t("export.pdf")}
      </button>
      <button type="button" className={btn} onClick={() => download(`${slug(plan)}-checklist.csv`, toCsv(plan, lang), "text/csv;charset=utf-8")}>
        <FileDown aria-hidden className="size-4" />
        {t("export.csv")}
      </button>
      <button type="button" className={btn} onClick={() => download(`${slug(plan)}.ics`, toIcs(plan, lang), "text/calendar;charset=utf-8")}>
        <CalendarPlus aria-hidden className="size-4" />
        {t("export.ics")}
      </button>
      <button type="button" className={btn} onClick={() => void copy()}>
        <ClipboardCopy aria-hidden className="size-4" />
        {t("export.copy")}
      </button>
      {canSpeak && (
        <button type="button" className={btn} aria-pressed={reading} onClick={read}>
          {reading ? <Square aria-hidden className="size-4" /> : <Volume2 aria-hidden className="size-4" />}
          {reading ? t("export.stop") : t("export.read")}
        </button>
      )}
    </div>
  );
}
