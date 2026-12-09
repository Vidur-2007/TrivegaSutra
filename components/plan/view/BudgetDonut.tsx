"use client";

import { Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatINR } from "@/lib/client/format";
import { useReducedMotion } from "@/components/site/Providers";

export type DonutSlice = { name: string; value: number; fill: string };

/** Decorative-plus chart: the budget table next to it is the accessible alternative. */
export default function BudgetDonut({ data, centerLabel, centerValue }: { data: DonutSlice[]; centerLabel: string; centerValue: string }) {
  const reduced = useReducedMotion();
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[280px]" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="96%" paddingAngle={1.5} stroke="#FFFDF8" strokeWidth={2} isAnimationActive={!reduced} />
          <Tooltip formatter={(v) => formatINR(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #E3DED2", fontSize: 13 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="micro text-muted-ink">{centerLabel}</p>
          <p className="font-mono text-xl text-ink">{centerValue}</p>
        </div>
      </div>
    </div>
  );
}
