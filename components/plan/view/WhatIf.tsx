"use client";

import { useId, useState } from "react";
import { FlaskConical, RefreshCw } from "lucide-react";
import { LIMITS, type Plan, type ReplanChange } from "@/lib/contracts";
import { Input } from "@/components/ui/input";
import { useLang, useT } from "@/lib/i18n";
import { formatINR, todayYmd } from "@/lib/client/format";
import { useRunStore } from "@/lib/client/runStore";
import { planText } from "@/lib/client/planText";
import { AgentAvatars } from "../room/AgentAvatars";
import { ChangesTab } from "./ChangesTab";
import { useReplan } from "./useReplan";

type Kind = "guests" | "budget" | "date" | "vendor_cancel";
const KINDS: Kind[] = ["guests", "budget", "date", "vendor_cancel"];

/** One line of live progress while the agents re-plan: avatars, narration, health trail. */
function CompactRoom() {
  const t = useT();
  const s = useRunStore();
  if (s.status === "idle") return null;
  return (
    <div className="dark flex flex-col gap-2 rounded-2xl bg-navy p-3 text-ivory">
      <AgentAvatars agents={s.agents} />
      {/* The full Agent Room owns the aria-live region; this copy is visual only. */}
      <p className="text-sm text-mist">{s.narration ? t(s.narration.key, s.narration.params) : t("whatif.running")}</p>
      {s.health.length > 0 && <p className="font-mono text-xs text-mist">{t("room.healthHistory", { list: s.health.map((h) => h.score).join(" → ") })}</p>}
    </div>
  );
}

/** What-if panel (spec 01 §3.6): change one thing, re-plan, see the diff. */
export function WhatIf() {
  const t = useT();
  const [lang] = useLang();
  const id = useId();
  const plan = useRunStore((s) => s.plan);
  const status = useRunStore((s) => s.status);
  const objections = useRunStore((s) => s.objections);
  // Keep the last finished plan as the base: the store clears `plan` while a replan streams.
  const [base, setBase] = useState<Plan | null>(null);
  if (plan && plan !== base) setBase(plan);
  const [kind, setKind] = useState<Kind>("guests");
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ran, setRan] = useState(false);
  const { busy, run } = useReplan(() => setRan(true));

  if (!base) return null;
  const categories = [...new Map(base.budget.lines.map((l) => [l.category, planText(base, lang, `budget.lines.${l.id}.category`, l.category)])).entries()];
  const current: Record<Kind, string> = {
    guests: String(base.input.guests),
    budget: formatINR(base.input.budget),
    date: base.input.date,
    vendor_cancel: "",
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    let change: ReplanChange | null = null;
    const n = Number(value.replace(/[,\s₹]/g, ""));
    if (kind === "guests") change = Number.isInteger(n) && n >= 1 && n <= LIMITS.guestsMax ? { kind, value: n } : null;
    if (kind === "budget") change = Number.isFinite(n) && n >= 0 && n <= LIMITS.budgetMax ? { kind, value: Math.round(n) } : null;
    if (kind === "date") change = /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= todayYmd() ? { kind, value } : null;
    if (kind === "vendor_cancel") change = value ? { kind, value } : null;
    if (!change) {
      setError(t(`whatif.invalid.${kind}`));
      return;
    }
    setRan(false);
    void run(base, change);
  };

  const running = busy || status === "running";
  const inputId = `${id}-value`;
  const errId = `${id}-err`;

  return (
    <section data-tour="whatif" aria-labelledby={`${id}-title`} className="paper-card flex flex-col gap-3 rounded-2xl p-4 text-ink">
      <h3 id={`${id}-title`} className="flex items-center gap-2 font-serif text-2xl">
        <FlaskConical aria-hidden className="size-5 text-mastermind-ink" />
        {t("whatif.title")}
      </h3>
      <p className="text-sm text-muted-ink">{t("whatif.desc")}</p>
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold">{t("whatif.kind")}</legend>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <label key={k} className={`tap pill inline-flex cursor-pointer items-center gap-2 border px-3 text-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-mastermind ${kind === k ? "border-ink bg-ink text-ivory" : "border-paper-border"}`}>
                <input
                  type="radio"
                  name={`${id}-kind`}
                  value={k}
                  checked={kind === k}
                  onChange={() => {
                    setKind(k);
                    setValue("");
                    setError(null);
                  }}
                  className="sr-only"
                />
                {t(k === "vendor_cancel" ? "whatif.vendor" : `whatif.${k}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1">
          <label htmlFor={inputId} className="text-sm font-semibold">
            {kind === "vendor_cancel" ? t("whatif.vendorPick") : t(`whatif.${kind}`)}
            {current[kind] && <span className="ml-2 font-normal text-muted-ink">({t("whatif.now", { v: current[kind] })})</span>}
          </label>
          {kind === "vendor_cancel" ? (
            <select id={inputId} value={value} onChange={(e) => setValue(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={error ? errId : undefined} className="tap rounded-xl border border-paper-border bg-ivory px-3 text-base">
              <option value="">—</option>
              {categories.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          ) : (
            <Input
              id={inputId}
              type={kind === "date" ? "date" : "text"}
              inputMode={kind === "date" ? undefined : "numeric"}
              min={kind === "date" ? todayYmd() : undefined}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errId : undefined}
              className="tap bg-ivory text-base"
              lang={lang}
            />
          )}
          {error && (
            <p id={errId} role="alert" className="text-sm text-devil-ink">
              {error}
            </p>
          )}
        </div>
        <button type="submit" disabled={running} className="tap pill inline-flex items-center justify-center gap-2 bg-ink px-5 font-semibold text-ivory disabled:opacity-60 sm:self-start">
          <RefreshCw aria-hidden className={`size-4 ${running ? "animate-spin" : ""}`} />
          {running ? t("whatif.running") : t("whatif.run")}
        </button>
      </form>
      {running && <CompactRoom />}
      {ran && plan?.diff && (
        <div className="flex flex-col gap-2">
          <h4 className="font-semibold">{t("changes.title")}</h4>
          <ChangesTab diff={plan.diff} plan={plan} objections={objections} />
        </div>
      )}
    </section>
  );
}
