"use client";

import { History, Trash2 } from "lucide-react";
import type { Plan } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import { formatDate, formatINR } from "@/lib/client/format";
import { planLabel, useHistory, useSavedPlans } from "@/lib/client/history";
import { initialRunState, useRunStore } from "@/lib/client/runStore";

/** Opens a saved plan as the finished run, so every plan tab, export and what-if works on it again. */
export function openSavedPlan(plan: Plan) {
  useRunStore.setState({
    ...initialRunState,
    status: "completed",
    mode: "plan",
    plan,
    reviews: plan.reviews,
    round: plan.reviews.length,
    health: [{ version: plan.version, score: plan.healthScore }],
    agents: { mastermind: "done", workhorse: "done", devils_advocate: "done" },
  });
}

/** Plans finished on this device (P2). Stored only in this browser. */
export function RecentPlans({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  const [lang] = useLang();
  const saved = useSavedPlans();
  const remove = useHistory((s) => s.remove);
  const current = useRunStore((s) => s.plan?.id);
  const running = useRunStore((s) => s.status === "running");
  if (!saved.length) return null;

  return (
    <section aria-labelledby="recent-title" className="glass dark flex flex-col gap-3 rounded-[var(--radius-sheet)] p-5">
      <h2 id="recent-title" className="flex items-center gap-2 text-lg font-semibold text-ivory">
        <History aria-hidden className="size-5" /> {t("recent.title")}
      </h2>
      <ul className="flex flex-col gap-2">
        {saved.map(({ plan, savedAt }) => (
          <li key={plan.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2">
            <button
              type="button"
              disabled={running}
              aria-current={plan.id === current ? "true" : undefined}
              onClick={() => {
                openSavedPlan(plan);
                onOpen();
              }}
              className="tap min-w-0 flex-1 rounded-lg px-2 text-left text-ivory hover:bg-white/10 disabled:opacity-50 aria-[current=true]:ring-2 aria-[current=true]:ring-workhorse"
            >
              <span className="block truncate font-medium">{planLabel(plan)}</span>
              <span className="block text-xs text-mist">
                {t("recent.meta", { date: formatDate(plan.input.date, lang), budget: formatINR(plan.budget.total), score: plan.healthScore })}
                <span className="sr-only"> · {t("recent.saved", { when: new Date(savedAt).toLocaleString(`${lang}-IN`) })}</span>
              </span>
            </button>
            <button type="button" onClick={() => remove(plan.id)} aria-label={t("recent.remove", { name: planLabel(plan) })} className="tap grid place-items-center rounded-lg px-2 text-mist hover:bg-white/10 hover:text-ivory">
              <Trash2 aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-mist">{t("recent.note")}</p>
    </section>
  );
}
