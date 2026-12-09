"use client";

import { useState, type ReactNode } from "react";
import type { Level } from "@/lib/ops";
import { Button } from "@/components/ui/button";

export const box = "rounded-xl border border-border bg-card p-4 text-ink";
export const lbl = "mb-1 block text-sm font-medium text-ink";
export const field = "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-ink";

/** One numbered, collapsible tool card. */
export function Tool({ n, title, tag, open, children }: { n: number; title: string; tag?: string; open?: boolean; children: ReactNode }) {
  return (
    <details className={box} open={open}>
      <summary className="cursor-pointer text-base font-semibold">
        <span className="mr-2 font-mono text-xs text-muted-ink">{String(n).padStart(2, "0")}</span>
        {title}
        {tag && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-ink">{tag}</span>}
      </summary>
      <div className="mt-3 space-y-3 text-sm">{children}</div>
    </details>
  );
}

const LEVEL_STYLE: Record<Level, string> = {
  high: "bg-[#E5484D] text-white",
  medium: "bg-[#F2A33A] text-[#1A1A1A]",
  low: "bg-muted text-ink",
};

/** Severity chip; the word is always shown, colour is only a second cue. */
export function Chip({ level, children }: { level: Level; children?: ReactNode }) {
  return <span className={`inline-block shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold uppercase ${LEVEL_STYLE[level]}`}>{children ?? level}</span>;
}

export function Meter({ pct, label }: { pct: number; label: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm"><span>{label}</span><span className="font-mono">{pct}%</span></div>
      <span className="mt-1 block h-2 w-full overflow-hidden rounded bg-muted" aria-hidden>
        <span className={`block h-full ${pct >= 80 ? "bg-[#2FB67C]" : pct >= 50 ? "bg-[#F2A33A]" : "bg-[#E5484D]"}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
      </span>
    </div>
  );
}

/** Copies text and says so for screen readers. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => setCopied(true), () => setCopied(false));
      }}
    >
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </Button>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted-ink">{children}</p>;
}
