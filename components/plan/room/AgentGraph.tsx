"use client";

import { useMemo } from "react";
import { Handle, MarkerType, Position, ReactFlow, type Edge, type Node, type NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { BrainCircuit, CalendarClock, Check, ClipboardList, Hammer, PieChart, ShieldAlert, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";

export type GraphNodeState = "idle" | "active" | "done" | "failed";

type NodeData = { label: string; icon: LucideIcon; color: string; state: GraphNodeState; small?: boolean };
type AgentFlowNode = Node<NodeData, "agent">;

function AgentNode({ data }: NodeProps<AgentFlowNode>) {
  const Icon = data.icon;
  const { state, color } = data;
  return (
    <div
      className={`relative flex items-center gap-2 rounded-2xl border bg-navy-2 px-3 text-ivory transition-all duration-500 ${data.small ? "h-10 w-[132px] text-xs" : "h-14 w-[150px] text-sm"}`}
      style={{
        borderColor: state === "idle" ? "rgba(255,255,255,0.14)" : color,
        boxShadow: state === "active" ? `0 0 0 4px ${color}33, 0 0 28px ${color}66` : "none",
        opacity: state === "idle" ? 0.6 : 1,
      }}
    >
      <Handle type="target" position={Position.Left} className="!opacity-0" />
      <Handle type="source" position={Position.Right} className="!opacity-0" />
      <Handle id="bs" type="source" position={Position.Bottom} className="!opacity-0" />
      <Handle id="bt" type="target" position={Position.Bottom} className="!opacity-0" />
      <Icon aria-hidden className="size-4 shrink-0" style={{ color }} />
      <span className="truncate font-medium">{data.label}</span>
      {state === "done" && <Check aria-hidden className="ml-auto size-4 shrink-0 text-approved" />}
      {state === "active" && <span aria-hidden className="ml-auto size-2 shrink-0 animate-pulse rounded-full" style={{ background: color }} />}
    </div>
  );
}

const nodeTypes = { agent: AgentNode };

export type AgentGraphProps = {
  labels: { mastermind: string; workhorse: string; devil: string; schedule: string; budget: string; checklist: string; risks: string; approved: string; round: string };
  states: { mastermind: GraphNodeState; workhorse: GraphNodeState; devil: GraphNodeState; schedule: GraphNodeState; budget: GraphNodeState; checklist: GraphNodeState; risks: GraphNodeState; approved: GraphNodeState };
  sendingBack: boolean;
  showBackEdge: boolean;
};

export default function AgentGraph({ labels, states, sendingBack, showBackEdge }: AgentGraphProps) {
  const nodes = useMemo<AgentFlowNode[]>(() => {
    const n = (id: string, x: number, y: number, data: NodeData): AgentFlowNode => ({ id, type: "agent", position: { x, y }, data, draggable: false, selectable: false });
    return [
      n("mastermind", 0, 88, { label: labels.mastermind, icon: BrainCircuit, color: "#6E7BFF", state: states.mastermind }),
      n("workhorse", 200, 88, { label: labels.workhorse, icon: Hammer, color: "#F2A33A", state: states.workhorse }),
      n("schedule", 410, 0, { label: labels.schedule, icon: CalendarClock, color: "#F2A33A", state: states.schedule, small: true }),
      n("budget", 410, 62, { label: labels.budget, icon: PieChart, color: "#F2A33A", state: states.budget, small: true }),
      n("checklist", 410, 124, { label: labels.checklist, icon: ClipboardList, color: "#F2A33A", state: states.checklist, small: true }),
      n("risks", 410, 186, { label: labels.risks, icon: TriangleAlert, color: "#F2A33A", state: states.risks, small: true }),
      n("devil", 610, 88, { label: labels.devil, icon: ShieldAlert, color: "#F0686D", state: states.devil }),
      n("approved", 820, 88, { label: labels.approved, icon: ShieldCheck, color: "#2FB67C", state: states.approved }),
    ];
  }, [labels, states]);

  const edges = useMemo<Edge[]>(() => {
    const live = (a: GraphNodeState) => a !== "idle";
    const e = (id: string, source: string, target: string, on: boolean, color = "rgba(245,242,234,0.5)"): Edge => ({
      id,
      source,
      target,
      animated: on,
      style: { stroke: on ? color : "rgba(255,255,255,0.15)", strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: on ? color : "rgba(255,255,255,0.25)" },
    });
    const steps = ["schedule", "budget", "checklist", "risks"] as const;
    return [
      e("m-w", "mastermind", "workhorse", live(states.workhorse), "#6E7BFF"),
      ...steps.map((s) => e(`w-${s}`, "workhorse", s, live(states[s]), "#F2A33A")),
      ...steps.map((s) => e(`${s}-d`, s, "devil", live(states.devil), "#F2A33A")),
      e("d-a", "devil", "approved", states.approved === "done", "#2FB67C"),
      ...(showBackEdge
        ? [
            {
              id: "d-w-back",
              source: "devil",
              target: "workhorse",
              sourceHandle: "bs",
              targetHandle: "bt",
              type: "smoothstep",
              animated: sendingBack,
              label: labels.round,
              labelStyle: { fill: "#F5F2EA", fontSize: 11, fontFamily: "var(--app-font-mono)" },
              labelBgStyle: { fill: "#0E1424" },
              style: { stroke: "#F0686D", strokeWidth: 2, strokeDasharray: "6 5" },
              markerEnd: { type: MarkerType.ArrowClosed, color: "#F0686D" },
            } satisfies Edge,
          ]
        : []),
    ];
  }, [states, sendingBack, showBackEdge, labels.round]);

  return (
    <div className="h-[240px] w-full" aria-hidden>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.12 }}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        panOnDrag={false}
        panOnScroll={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        zoomOnDoubleClick={false}
        preventScrolling={false}
        forceColorMode="dark"
        style={{ background: "transparent" }}
      />
    </div>
  );
}
