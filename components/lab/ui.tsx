/** Small presentational pieces shared by the Data Lab cards. */
import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";

export const fieldLabel = "block text-xs font-medium text-muted-ink";

/** Cards open on first load: the two headline forecasts, the queue, budget risk and critical path. */
const OPEN_BY_DEFAULT = new Set([1, 2, 6, 13, 30]);

/** Share as a whole percentage, e.g. 0.237 → "24%". */
export const pct = (p: number) => `${Math.round(p * 100)}%`;

/** A collapsible model card with its number, title and method tag. */
export function Card({ id, title, model, children }: { id: number; title: string; model: string; children: ReactNode }) {
  return (
    <details id={`lab-${id}`} className="rounded-xl border border-border bg-card p-4 text-ink" open={OPEN_BY_DEFAULT.has(id)}>
      <summary className="cursor-pointer text-base font-semibold">
        <span className="mr-2 font-mono text-xs text-muted-ink">{String(id).padStart(2, "0")}</span>
        {title}
        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-ink">{model}</span>
      </summary>
      <div className="mt-3 space-y-2 text-sm">{children}</div>
    </details>
  );
}

/** A labelled number input; an empty or invalid entry keeps the previous value. */
export function Num({ label, value, set, step = 1 }: { label: string; value: number; set: (v: number) => void; step?: number }) {
  return (
    <label className="flex flex-col gap-1">
      <span className={fieldLabel}>{label}</span>
      <Input
        type="number"
        step={step}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          set(e.target.value !== "" && Number.isFinite(next) ? next : value);
        }}
        className="h-9 w-full"
      />
    </label>
  );
}

/** A labelled single-line text input. */
export function TextField({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  return (
    <label className={fieldLabel}>
      {label}
      <Input value={value} onChange={(e) => set(e.target.value)} className="mt-1 h-9" />
    </label>
  );
}

export const Grid = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{children}</div>;
export const Big = ({ children }: { children: ReactNode }) => <p className="font-mono text-2xl">{children}</p>;
export const Note = ({ children }: { children: ReactNode }) => <p className="text-xs text-muted-ink">{children}</p>;
export const Sample = () => <Note>Sample input: replace it with your own numbers.</Note>;
export const Warn = ({ children }: { children: ReactNode }) => <p className="text-[#B4232A]">{children}</p>;

/** Horizontal bar: green under 60, amber to 90, red above (of `max`). */
export function Bar({ v, max = 100 }: { v: number; max?: number }) {
  const width = Math.min(100, (v / max) * 100);
  const colour = width >= 90 ? "bg-[#E5484D]" : width >= 60 ? "bg-[#F2A33A]" : "bg-[#2FB67C]";
  return (
    <span className="mt-1 block h-2 w-full overflow-hidden rounded bg-muted" aria-hidden>
      <span className={`block h-full ${colour}`} style={{ width: `${width}%` }} />
    </span>
  );
}

export function Table({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className="border-b border-border py-1 pr-2 font-medium text-muted-ink">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} className="border-b border-border/50 py-1 pr-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
