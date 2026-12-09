"use client";

import { Accessibility, Armchair, Droplets, HeartPulse, Table2, Trash2, Users, UtensilsCrossed, type LucideIcon } from "lucide-react";
import type { Plan, Quantities } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import type { DictKey } from "@/lib/i18n/en";
import { formatNumber } from "@/lib/client/format";
import { planText } from "@/lib/client/planText";

const CARDS: { k: keyof Omit<Quantities, "notes">; icon: LucideIcon; label: DictKey }[] = [
  { k: "foodPortions", icon: UtensilsCrossed, label: "qty.foodPortions" },
  { k: "waterLitres", icon: Droplets, label: "qty.waterLitres" },
  { k: "chairs", icon: Armchair, label: "qty.chairs" },
  { k: "tables", icon: Table2, label: "qty.tables" },
  { k: "volunteers", icon: Users, label: "qty.volunteers" },
  { k: "firstAidKits", icon: HeartPulse, label: "qty.firstAidKits" },
  { k: "dustbins", icon: Trash2, label: "qty.dustbins" },
  { k: "accessibleSeats", icon: Accessibility, label: "qty.accessibleSeats" },
];

export function QuantitiesTab({ q, plan }: { q: Quantities; plan: Plan | null }) {
  const t = useT();
  const [lang] = useLang();
  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm text-muted-ink">{t("qty.note")}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {CARDS.map(({ k, icon: Icon, label }) => (
          <li key={k} className="paper-card flex flex-col gap-1 rounded-2xl p-3">
            <Icon aria-hidden className="size-5 text-workhorse-ink" />
            <span className="font-mono text-2xl text-ink">{formatNumber(q[k])}</span>
            <span className="text-sm font-medium text-ink">{t(label)}</span>
            <span className="micro text-muted-ink">{t("plan.estimate")}</span>
          </li>
        ))}
      </ul>
      {q.notes.length > 0 && (
        <section aria-labelledby="qty-rules" className="paper-card rounded-2xl p-4">
          <h4 id="qty-rules" className="font-semibold text-ink">
            {t("qty.rules")}
          </h4>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
            {q.notes.map((n, i) => (
              <li key={i}>{planText(plan, lang, `quantities.notes.${i}`, n)}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
