"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Which plan a data page shows: the bundled sample (default) or the user's own last plan. */
export type DataSource = "sample" | "mine";

export interface DataSourceLabels {
  sampleNote: string;
  mineNote: string;
  useMine: string;
  useSample: string;
  tryReal: string;
}

/**
 * The bar at the top of Insights, Live and Suite. It says which data the page is showing and
 * offers the switch: "use my plan" when the user has one, "back to sample", and a link to plan
 * a real event.
 */
export function DataSourceBar({
  source,
  hasMine,
  onChange,
  labels,
}: {
  source: DataSource;
  hasMine: boolean;
  onChange: (next: DataSource) => void;
  labels: DataSourceLabels;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-ink">
      <p className="text-sm" aria-live="polite">
        {source === "sample" ? labels.sampleNote : labels.mineNote}
      </p>
      <div className="flex flex-wrap gap-2">
        {source === "sample" && hasMine && (
          <Button className="h-10" onClick={() => onChange("mine")}>
            {labels.useMine}
          </Button>
        )}
        {source === "mine" && (
          <Button variant="outline" className="h-10" onClick={() => onChange("sample")}>
            {labels.useSample}
          </Button>
        )}
        <Button asChild variant={source === "sample" && !hasMine ? "default" : "outline"} className="h-10">
          <Link href="/plan">{labels.tryReal}</Link>
        </Button>
      </div>
    </div>
  );
}
