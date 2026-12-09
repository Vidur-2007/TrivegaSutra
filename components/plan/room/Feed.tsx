"use client";

import { useEffect, useRef } from "react";
import { BookOpen, CircleCheck, CircleX, Wrench } from "lucide-react";
import type { StreamEvent } from "@/lib/contracts";
import { useT } from "@/lib/i18n";
import type { AgentKey } from "@/lib/client/runStore";
import { agentColor } from "@/lib/client/tokens";
import { AgentAvatar } from "./AgentAvatars";

const isAgent = (a: unknown): a is AgentKey => a === "mastermind" || a === "workhorse" || a === "devils_advocate";

function FeedLine({ e }: { e: StreamEvent }) {
  const t = useT();
  switch (e.type) {
    case "agent.message":
      return (
        <li className="flex items-start gap-3">
          {isAgent(e.agent) ? <AgentAvatar agent={e.agent} size={30} /> : <span className="size-[30px]" aria-hidden />}
          <p className="pt-1 text-sm text-ivory">
            <span className="font-semibold" style={{ color: isAgent(e.agent) ? agentColor[e.agent].onNavy : undefined }}>
              {t(`agent.${e.agent ?? "system"}`)}:
            </span>{" "}
            {e.data.text}
          </p>
        </li>
      );
    case "agent.started":
      return (
        <li className="micro flex items-center gap-2 pl-[42px] text-mist">
          <span aria-hidden className="h-px w-4 bg-white/20" />
          {t(`agent.${e.agent ?? "system"}`)} · {e.data.task}
        </li>
      );
    case "tool.result":
      return (
        <li className="pl-[42px]">
          <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[0.75rem] ${e.data.ok ? "border-white/15 text-mist" : "border-devil-light/60 text-devil-light"}`}>
            {e.data.ok ? <Wrench aria-hidden className="size-3 shrink-0" /> : <CircleX aria-hidden className="size-3 shrink-0" />}
            <span className="truncate">
              {e.data.tool} · {e.data.summary} · {e.data.ms} ms
            </span>
          </span>
        </li>
      );
    case "retrieval.hits":
      return (
        <li className="pl-[42px]">
          <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-mastermind/40 px-2.5 py-1 text-[0.75rem] text-ivory">
            <BookOpen aria-hidden className="size-3 shrink-0 text-mastermind" />
            <span className="truncate">
              {t("room.playbooks")}: {e.data.hits.map((h) => h.title).join(" · ")}
            </span>
          </span>
        </li>
      );
    case "fix.applied":
      return (
        <li className="pl-[42px]">
          <span className="inline-flex max-w-full items-start gap-1.5 rounded-xl border border-approved/50 bg-approved/10 px-2.5 py-1 text-[0.8rem] text-ivory">
            <CircleCheck aria-hidden className="mt-0.5 size-3.5 shrink-0 text-approved" />
            <span>{e.data.change.reason}</span>
          </span>
        </li>
      );
    case "run.failed":
      return (
        <li className="pl-[42px] text-sm text-devil-light">
          <CircleX aria-hidden className="mr-1 inline size-4" />
          {t("room.failed", { message: e.data.message })}
        </li>
      );
    default:
      return null;
  }
}

const SHOWN = new Set(["agent.message", "agent.started", "tool.result", "retrieval.hits", "fix.applied", "run.failed"]);

export function Feed({ events }: { events: StreamEvent[] }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const items = events.filter((e) => SHOWN.has(e.type));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Follow new lines only when the reader is already near the bottom.
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) el.scrollTop = el.scrollHeight;
  }, [items.length]);

  return (
    <section aria-label={t("room.feed")}>
      <h3 className="micro mb-2 text-mist">{t("room.feed")}</h3>
      <div ref={ref} tabIndex={0} className="max-h-[340px] overflow-y-auto rounded-2xl border border-white/10 bg-black/15 p-3">
        <ol className="flex flex-col gap-2.5">
          {items.map((e) => (
            <FeedLine key={e.seq} e={e} />
          ))}
        </ol>
      </div>
    </section>
  );
}
