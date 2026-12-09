"use client";

import { BrainCircuit, Check, Hammer, ShieldAlert, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n";
import type { AgentKey, AgentState } from "@/lib/client/runStore";
import { agentColor } from "@/lib/client/tokens";

export const AGENT_ICON: Record<AgentKey, LucideIcon> = {
  mastermind: BrainCircuit,
  workhorse: Hammer,
  devils_advocate: ShieldAlert,
};

export function AgentAvatar({ agent, size = 40 }: { agent: AgentKey; size?: number }) {
  const Icon = AGENT_ICON[agent];
  const c = agentColor[agent].onNavy;
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full border-2 bg-navy" style={{ width: size, height: size, borderColor: c }}>
      <Icon className="size-[45%]" style={{ color: c }} />
    </span>
  );
}

export function AgentAvatars({ agents }: { agents: Record<AgentKey, AgentState> }) {
  const t = useT();
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      {(["mastermind", "workhorse", "devils_advocate"] as const).map((a) => {
        const st = agents[a];
        const c = agentColor[a].onNavy;
        return (
          <li
            key={a}
            className="glass relative flex items-center gap-3 rounded-2xl p-3 transition-shadow duration-500"
            style={st === "active" ? { boxShadow: `0 0 0 2px ${c}, 0 0 30px -6px ${c}` } : undefined}
          >
            <span className="relative">
              <AgentAvatar agent={a} />
              {st === "active" && <span aria-hidden className="fx absolute inset-0 animate-ping rounded-full border-2 opacity-40" style={{ borderColor: c }} />}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-ivory">{t(`agent.${a}`)}</span>
              <span className="block text-xs text-mist">{t(`agent.${a}.role`)}</span>
              <span className="micro mt-1 inline-flex items-center gap-1" style={{ color: st === "idle" ? "#A3ABBD" : c }}>
                {st === "done" ? <Check aria-hidden className="size-3" /> : <span aria-hidden className="inline-block size-1.5 rounded-full" style={{ background: st === "idle" ? "#A3ABBD" : c }} />}
                {t(`agent.state.${st}`)}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
