"use client";

import { useEffect, useMemo, useState } from "react";
import { Award, Coffee, Package, Sparkles, Utensils, Wrench, type LucideIcon } from "lucide-react";
import type { Plan, ScheduleItem, ScheduleItemKind } from "@/lib/contracts";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLang, useT } from "@/lib/i18n";
import { useA11yStore } from "@/lib/a11y/store";
import { planText } from "@/lib/client/planText";
import { toMinutes } from "@/lib/client/format";
import { Why } from "./Why";

export const KIND: Record<ScheduleItemKind, { icon: LucideIcon; cls: string }> = {
  setup: { icon: Wrench, cls: "slot hatched bg-[#ECE7DB] border-[#BDB4A0]" },
  activity: { icon: Sparkles, cls: "slot bg-[#E7E9FF] border-[#8C95F0]" },
  meal: { icon: Utensils, cls: "slot bg-[#FBEAD1] border-[#E0A54F]" },
  break: { icon: Coffee, cls: "slot bg-[#DDF2E7] border-[#6CC49C]" },
  ceremony: { icon: Award, cls: "slot bg-[#FBE1E2] border-[#E68A8D]" },
  teardown: { icon: Package, cls: "slot hatched bg-[#ECE7DB] border-[#BDB4A0]" },
};

const PX_PER_MIN = 1.15;

function SlotDetails({ it, plan }: { it: ScheduleItem; plan: Plan | null }) {
  const t = useT();
  const [lang] = useLang();
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="font-semibold">{planText(plan, lang, `schedule.${it.id}.title`, it.title)}</p>
      <p className="font-mono text-xs">
        {it.start}–{it.end} · {t(`kind.${it.kind}`)}
      </p>
      <p>
        {t("schedule.space")}: {planText(plan, lang, `schedule.${it.id}.space`, it.space)} · {t("schedule.owner")}: {planText(plan, lang, `schedule.${it.id}.ownerRole`, it.ownerRole)}
      </p>
      {it.notes && <p>{planText(plan, lang, `schedule.${it.id}.notes`, it.notes)}</p>}
      <p className="border-t border-border pt-2">
        <span className="font-semibold">{t("plan.why")} </span>
        {planText(plan, lang, `schedule.${it.id}.rationale`, it.rationale)}
      </p>
    </div>
  );
}

function Timeline({ items, plan }: { items: ScheduleItem[]; plan: Plan | null }) {
  const t = useT();
  const [lang] = useLang();
  const spaces = useMemo(() => [...new Set(items.map((i) => i.space))], [items]);
  /** A lane is named by its space; the translation comes from the first item in that space. */
  const spaceLabel = (s: string) => {
    const first = items.find((i) => i.space === s);
    return first ? planText(plan, lang, `schedule.${first.id}.space`, s) : s;
  };
  const start = Math.floor(Math.min(...items.map((i) => toMinutes(i.start))) / 60) * 60;
  const end = Math.ceil(Math.max(...items.map((i) => toMinutes(i.end))) / 60) * 60;
  const height = (end - start) * PX_PER_MIN;
  const hours = Array.from({ length: (end - start) / 60 + 1 }, (_, i) => start + i * 60);

  return (
    <div className="overflow-x-auto rounded-2xl border border-paper-border bg-paper" tabIndex={0} aria-label={t("schedule.timeline")}>
      <div className="grid min-w-max" style={{ gridTemplateColumns: `56px repeat(${spaces.length}, minmax(150px, 1fr))` }}>
        <div className="sticky left-0 z-10 border-b border-paper-border bg-paper" />
        {spaces.map((s) => (
          <div key={s} className="micro border-b border-l border-paper-border px-2 py-2 text-muted-ink">
            {spaceLabel(s)}
          </div>
        ))}
        <div className="sticky left-0 z-10 bg-paper" style={{ height }}>
          {hours.map((h) => (
            <span key={h} className="absolute right-2 -translate-y-1/2 font-mono text-[0.7rem] text-muted-ink" style={{ top: (h - start) * PX_PER_MIN }}>
              {String(Math.floor(h / 60)).padStart(2, "0")}:00
            </span>
          ))}
        </div>
        {spaces.map((space) => (
          <div key={space} className="relative border-l border-paper-border" style={{ height }}>
            {hours.map((h) => (
              <span key={h} aria-hidden className="absolute inset-x-0 border-t border-dashed border-paper-border" style={{ top: (h - start) * PX_PER_MIN }} />
            ))}
            {items
              .filter((i) => i.space === space)
              .map((it) => {
                const k = KIND[it.kind];
                const Icon = k.icon;
                const top = (toMinutes(it.start) - start) * PX_PER_MIN;
                const h = Math.max(30, (toMinutes(it.end) - toMinutes(it.start)) * PX_PER_MIN - 2);
                return (
                  <Popover key={it.id}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={`absolute inset-x-1.5 overflow-hidden rounded-xl border px-2 py-1 text-left text-ink shadow-sm transition-transform hover:z-10 hover:scale-[1.02] ${k.cls}`}
                        style={{ top, height: h }}
                        aria-label={`${it.start}–${it.end} ${planText(plan, lang, `schedule.${it.id}.title`, it.title)}, ${t(`kind.${it.kind}`)}`}
                      >
                        <span className="flex items-center gap-1 text-xs font-semibold leading-tight">
                          <Icon aria-hidden className="size-3 shrink-0" />
                          <span className="truncate">{planText(plan, lang, `schedule.${it.id}.title`, it.title)}</span>
                        </span>
                        {h > 40 && (
                          <span className="block font-mono text-[0.68rem] text-muted-ink">
                            {it.start}–{it.end}
                          </span>
                        )}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent className="w-80">
                      <SlotDetails it={it} plan={plan} />
                    </PopoverContent>
                  </Popover>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}

function ListView({ items, plan }: { items: ScheduleItem[]; plan: Plan | null }) {
  const t = useT();
  const [lang] = useLang();
  return (
    <ol className="flex flex-col gap-2">
      {items.map((it) => {
        const k = KIND[it.kind];
        const Icon = k.icon;
        return (
          <li key={it.id} className="paper-card rounded-2xl p-3">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-sm text-ink">
                {it.start}–{it.end}
              </span>
              <span className="font-semibold text-ink">{planText(plan, lang, `schedule.${it.id}.title`, it.title)}</span>
              <span className="inline-flex items-center gap-1 text-xs text-muted-ink">
                <Icon aria-hidden className="size-3" /> {t(`kind.${it.kind}`)}
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-ink">
              {t("schedule.space")}: {planText(plan, lang, `schedule.${it.id}.space`, it.space)} · {t("schedule.owner")}: {planText(plan, lang, `schedule.${it.id}.ownerRole`, it.ownerRole)}
            </p>
            <div className="mt-1"><Why text={planText(plan, lang, `schedule.${it.id}.rationale`, it.rationale)} label={planText(plan, lang, `schedule.${it.id}.title`, it.title)} /></div>
          </li>
        );
      })}
    </ol>
  );
}

export function ScheduleTab({ items, plan }: { items: ScheduleItem[]; plan: Plan | null }) {
  const t = useT();
  const simple = useA11yStore((s) => s.simpleView);
  const [view, setView] = useState<"timeline" | "list">("list");
  useEffect(() => {
    // Default to the timeline on wide screens; list on phones and in simple view.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!simple && window.matchMedia("(min-width: 768px)").matches) setView("timeline");
  }, [simple]);

  const sorted = useMemo(() => [...items].sort((a, b) => a.day - b.day || toMinutes(a.start) - toMinutes(b.start)), [items]);
  const days = [...new Set(sorted.map((i) => i.day))];
  const effective = simple ? "list" : view;

  return (
    <div className="flex flex-col gap-4">
      {!simple && (
        <div role="radiogroup" aria-label={t("schedule.view")} className="inline-flex self-start rounded-full border border-paper-border bg-paper p-1">
          {(["timeline", "list"] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => setView(v)} className={`tap rounded-full px-4 text-sm font-medium ${view === v ? "bg-ink text-ivory" : "text-ink"}`}>
              {t(`schedule.${v}`)}
            </button>
          ))}
        </div>
      )}
      {days.map((d) => {
        const dayItems = sorted.filter((i) => i.day === d);
        return (
          <section key={d} aria-label={t("schedule.day", { n: d })} className="flex flex-col gap-2">
            {days.length > 1 && <h4 className="micro text-muted-ink">{t("schedule.day", { n: d })}</h4>}
            {effective === "timeline" ? <Timeline items={dayItems} plan={plan} /> : <ListView items={dayItems} plan={plan} />}
          </section>
        );
      })}
    </div>
  );
}
