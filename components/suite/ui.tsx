/** Shared pieces for the Event Intelligence Suite tools. */
import type { ReactNode } from "react";

export const fieldLabel = "mb-1 block text-sm font-medium text-ink";
export const selectClass = "h-10 w-full rounded-md border border-input bg-background px-2";

/** The value as a number, or `fallback` when the field is empty or not a number. */
export function num(value: string, fallback = 0): number {
  return Number.isFinite(Number(value)) && value !== "" ? Number(value) : fallback;
}

/** A numbered, collapsible tool card; the first four open on load. */
export function Tool({ n, title, tag, children }: { n: number; title: string; tag?: string; children: ReactNode }) {
  return (
    <details className="rounded-xl border border-border bg-card p-4 text-ink" open={n <= 4}>
      <summary className="cursor-pointer text-base font-semibold">
        <span className="mr-2 font-mono text-xs text-muted-ink">{String(n).padStart(2, "0")}</span>
        {title}
        {tag && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-ink">{tag}</span>}
      </summary>
      <div className="mt-3 space-y-2 text-sm">{children}</div>
    </details>
  );
}

/** A section heading with its two-column grid of tools. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="mt-8 text-lg font-semibold text-ivory">{title}</h2>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">{children}</div>
    </>
  );
}

/** Small grey footnote under a tool (method, assumptions, limits). */
export const Hint = ({ children }: { children: ReactNode }) => <p className="text-xs text-muted-ink">{children}</p>;

/** Progress bar: green from 80, amber from 50, red below. */
export function Bar({ pct }: { pct: number }) {
  const colour = pct >= 80 ? "bg-[#2FB67C]" : pct >= 50 ? "bg-[#F2A33A]" : "bg-[#E5484D]";
  return (
    <span className="mt-1 block h-2 w-full overflow-hidden rounded bg-muted" aria-hidden>
      <span className={`block h-full ${colour}`} style={{ width: `${pct}%` }} />
    </span>
  );
}

/** A labelled score row with a bar and the sentence explaining it. */
export function ScoreRow({ label, value, basis, unit = "" }: { label: string; value: number; basis: string; unit?: string }) {
  return (
    <div>
      <p className="flex justify-between">
        <span>{label}</span>
        <span className="font-mono">
          {value}
          {unit}
        </span>
      </p>
      <Bar pct={value} />
      <Hint>{basis}</Hint>
    </div>
  );
}

/** "+12 %", "-3 %" or "—". */
export const signedPct = (d: number | null) => (d === null ? "—" : `${d > 0 ? "+" : ""}${d} %`);
