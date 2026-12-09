"use client";

import { useEffect, useState } from "react";
import { animate } from "motion/react";
import { CircleCheck, CircleX } from "lucide-react";
import type { Review } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import { en, type DictKey } from "@/lib/i18n/en";
import { planText } from "@/lib/client/planText";
import { useRunStore } from "@/lib/client/runStore";
import { useReducedMotion } from "@/components/site/Providers";

const colorFor = (s: number) => (s >= 85 ? "#2FB67C" : s >= 60 ? "#F2A33A" : "#F0686D");

export function HealthScore({ history, review }: { history: { version: number; score: number }[]; review: Review | null }) {
  const t = useT();
  const [lang] = useLang();
  const plan = useRunStore((s) => s.plan);
  /** Known rule checks have UI translations; LLM checks use the plan's translation if any. */
  const checkLabel = (id: string, label: string) => (`checks.${id}` in en ? t(`checks.${id}` as DictKey) : planText(plan, lang, `checks.${id}.label`, label));
  const reduced = useReducedMotion();
  const target = history.at(-1)?.score ?? null;
  const [shown, setShown] = useState<number | null>(target);

  useEffect(() => {
    if (target === null) return;
    if (reduced) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShown(target);
      return;
    }
    const c = animate(shown ?? 0, target, { duration: 1.2, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduced]);

  const r = 42;
  const circ = 2 * Math.PI * r;
  const value = shown ?? 0;
  const passed = review?.checks.filter((c) => c.passed).length ?? 0;

  return (
    <div className="glass flex flex-col gap-3 rounded-2xl p-4">
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 100 100" className="size-24 shrink-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="8" />
          <circle cx="50" cy="50" r={r} fill="none" stroke={target === null ? "transparent" : colorFor(value)} strokeWidth="8" strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - value / 100)} />
        </svg>
        <div>
          <p className="micro text-mist">{t("room.health")}</p>
          <p className="font-mono text-4xl text-ivory" aria-hidden>
            {target === null ? "—" : value}
          </p>
          <p className="sr-only">{target === null ? "—" : `${t("room.health")}: ${target}`}</p>
          {history.length > 1 && (
            <p className="font-mono text-xs text-mist">{t("room.healthHistory", { list: history.map((h) => h.score).join(" → ") })}</p>
          )}
        </div>
      </div>
      {review && (
        <details className="group text-sm">
          <summary className="tap flex cursor-pointer items-center font-medium text-ivory">{t("room.checks", { passed, total: review.checks.length })}</summary>
          <ul className="mt-2 grid gap-1 sm:grid-cols-2">
            {review.checks.map((c) => (
              <li key={c.id} className="flex items-start gap-1.5 text-xs">
                {c.passed ? <CircleCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-approved" /> : <CircleX aria-hidden className="mt-0.5 size-3.5 shrink-0 text-devil-light" />}
                <span className="text-ivory/90">
                  <span className="sr-only">{c.passed ? t("room.check.passed") : t("room.check.failed")}: </span>
                  {checkLabel(c.id, c.label)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
