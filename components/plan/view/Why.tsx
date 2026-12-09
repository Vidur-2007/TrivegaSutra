"use client";

import { HelpCircle } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/lib/i18n";

/** "Why?" button with the rationale in a popover (Radix: focus moves in, Escape closes, focus returns). */
export function Why({ text, label }: { text: string; label?: string }) {
  const t = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label ? `${t("plan.why")} ${label}` : t("plan.why")}
          className="tap -my-2 inline-flex items-center gap-1 rounded-full px-2 text-xs font-semibold text-mastermind-ink hover:bg-mastermind/10"
        >
          <HelpCircle aria-hidden className="size-3.5" />
          {t("plan.why")}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 text-sm leading-relaxed">{text}</PopoverContent>
    </Popover>
  );
}
