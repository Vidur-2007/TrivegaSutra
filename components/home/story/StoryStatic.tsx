"use client";

import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import type { DictKey } from "@/lib/i18n/en";
import { formatINR, formatNumber } from "@/lib/client/format";
import { Hero } from "../Hero";
import { AgentOrbit } from "../AgentOrbit";
import { Phone } from "./Phone";

const CHIP_KEYS: DictKey[] = ["story.chip.stage", "story.chip.catering", "story.chip.permissions", "story.chip.sound", "story.chip.volunteers"];

function Chapter({ n, children }: { n: number; children: ReactNode }) {
  const t = useT();
  const k = (s: string) => `story.ch${n}.${s}` as DictKey;
  return (
    <section aria-labelledby={`static-ch${n}`} className="border-t border-white/10">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-14 sm:py-20 lg:grid-cols-2">
        <div>
          <p className="micro text-mist">
            {String(n).padStart(2, "0")} · {t(`story.label.${n}` as DictKey)}
          </p>
          <h2 id={`static-ch${n}`} className="mt-3 font-serif text-4xl leading-[1.05] text-ivory sm:text-5xl">
            {t(k("lead"))} <em className="text-workhorse">{t(k("accent"))}</em>
          </h2>
          <p className="mt-4 max-w-lg text-lg text-ivory/85">{t(k("body"))}</p>
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}

/** Reduced motion and simple view: the five chapters as stacked sections with still illustrations. */
export function StoryStatic() {
  const t = useT();
  return (
    <div className="dark bg-navy">
      <Hero />
      <Chapter n={1}>
        <ul aria-label={t("story.fig.1")} className="flex flex-wrap gap-2">
          {CHIP_KEYS.map((c) => (
            <li key={c} className="glass rounded-full px-4 py-2 text-ivory">
              {t(c)}
            </li>
          ))}
        </ul>
      </Chapter>
      <Chapter n={2}>
        <dl className="grid grid-cols-3 gap-3">
          {[
            [formatINR(200000), t("story.counter.budget")],
            [formatNumber(500), t("story.counter.guests")],
            ["1", t("story.counter.days")],
          ].map(([v, label]) => (
            <div key={label} className="glass rounded-[var(--radius-card)] p-4">
              <dt className="micro text-mist">{label}</dt>
              <dd className="mt-1 font-serif text-2xl text-ivory sm:text-4xl">{v}</dd>
            </div>
          ))}
        </dl>
      </Chapter>
      <Chapter n={3}>
        <svg viewBox="0 0 400 140" role="img" aria-label={t("story.fig.3")} className="h-auto w-full">
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={8 + i * 66} y={30} width={58} height={26} rx={6} fill="#F5F2EA" opacity={0.85} />
          ))}
          <rect x={250} y={44} width={70} height={26} rx={6} fill="#E5484D" />
          <rect x={8} y={100} width={300} height={10} rx={5} fill="#F5F2EA" opacity={0.85} />
          <rect x={308} y={100} width={84} height={10} rx={5} fill="#E5484D" />
          <line x1={308} x2={308} y1={88} y2={122} stroke="#F5F2EA" strokeDasharray="3 3" />
          <text x={252} y={22} fill="#F0686D" fontSize="12" fontWeight="600">
            ⚠ {t("story.ch3.overlap")}
          </text>
          <text x={312} y={136} fill="#F0686D" fontSize="12" fontWeight="600">
            ⚠ {t("story.ch3.over")}
          </text>
        </svg>
      </Chapter>
      <Chapter n={4}>
        <div className="mx-auto max-w-sm">
          <AgentOrbit label={t("home.illustration")} names={[t("agent.mastermind"), t("agent.workhorse"), t("agent.devils_advocate")]} />
        </div>
      </Chapter>
      <Chapter n={5}>
        <Phone />
      </Chapter>
    </div>
  );
}
