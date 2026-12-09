"use client";

import { motion } from "motion/react";
import { CircleCheck, Info, OctagonAlert, TriangleAlert } from "lucide-react";
import { useLang, useT } from "@/lib/i18n";
import { useRunStore, type TrackedObjection } from "@/lib/client/runStore";
import { planText } from "@/lib/client/planText";

export function ObjectionCard({ o }: { o: TrackedObjection }) {
  const t = useT();
  const [lang] = useLang();
  const plan = useRunStore((s) => s.plan);
  const tx = (field: "title" | "evidence" | "suggestedFix", v: string) => planText(plan, lang, `objections.${o.id}.${field}`, v);
  const fixed = o.status === "fixed";
  const minor = o.severity === "minor";
  const Icon = fixed ? CircleCheck : minor ? Info : o.severity === "blocker" ? OctagonAlert : TriangleAlert;
  const tone = fixed ? "border-approved bg-approved/10" : minor ? "border-white/25 bg-white/5" : "border-devil bg-devil/10";
  const iconColor = fixed ? "text-approved" : minor ? "text-mist" : "text-devil-light";

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12, rotateX: -8 }}
      animate={{ opacity: 1, y: 0, rotateX: 0, scale: fixed ? [1, 1.02, 1] : 1 }}
      transition={{ duration: 0.6 }}
      className={`rounded-2xl border-l-4 border p-4 transition-colors duration-700 ${tone}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Icon aria-hidden className={`size-5 shrink-0 ${iconColor}`} />
        <span className={`micro font-bold ${iconColor}`}>{fixed ? t("room.fixedIn", { n: o.fixedRound ?? o.round + 1 }) : t(`room.severity.${o.severity}`)}</span>
        <span className="micro text-mist">· {t(o.source === "rule" ? "room.source.rule" : "room.source.llm")}</span>
        <span className="micro ml-auto text-mist">{o.checkId}</span>
      </div>
      {o.title && <p className="mt-2 font-semibold text-ivory">{tx("title", o.title)}</p>}
      <dl className="mt-2 grid gap-1.5 text-sm">
        <div>
          <dt className="sr-only">{t("room.evidence")}</dt>
          <dd className="text-ivory/95">{tx("evidence", o.evidence)}</dd>
        </div>
        {o.affectedIds.length > 0 && (
          <div className="flex gap-1.5 text-mist">
            <dt>{t("room.affected")}:</dt>
            <dd className="font-mono text-xs leading-5">{o.affectedIds.join(", ")}</dd>
          </div>
        )}
        {!fixed && (
          <div className="text-mist">
            <dt className="inline">{t("room.suggestedFix")}: </dt>
            <dd className="inline text-ivory/90">{tx("suggestedFix", o.suggestedFix)}</dd>
          </div>
        )}
      </dl>
      {fixed && o.fixes.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1 border-t border-approved/30 pt-2 text-sm text-ivory">
          {o.fixes.map((f, i) => (
            <li key={i} className="flex gap-1.5">
              <CircleCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-approved" />
              {f.reason}
            </li>
          ))}
        </ul>
      )}
    </motion.li>
  );
}
