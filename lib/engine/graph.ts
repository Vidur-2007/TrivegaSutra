import Graph from "graphology";
import type { Task } from "@/lib/contracts";

/**
 * Directed task graph with an edge prerequisite → dependent for every `dependsOn`.
 * Unknown prerequisite ids are ignored (they are not tasks in this checklist).
 */
export function buildTaskGraph(tasks: Pick<Task, "id" | "dependsOn">[]): Graph {
  const g = new Graph({ type: "directed", multi: false, allowSelfLoops: true });
  for (const t of tasks) if (!g.hasNode(t.id)) g.addNode(t.id);
  for (const t of tasks) {
    for (const dep of t.dependsOn) if (g.hasNode(dep)) g.mergeEdge(dep, t.id);
  }
  return g;
}

/**
 * Every dependency cycle, as the list of task ids in it (Tarjan's strongly connected components;
 * a component of size > 1, or a self-loop, is a cycle). Deterministic order.
 */
export function findCycles(g: Graph): string[][] {
  let index = 0;
  const idx = new Map<string, number>();
  const low = new Map<string, number>();
  const onStack = new Set<string>();
  const stack: string[] = [];
  const cycles: string[][] = [];

  const visit = (root: string) => {
    // iterative DFS to stay safe on long chains
    const work: { node: string; next: number; succ: string[] }[] = [];
    const enter = (n: string) => {
      idx.set(n, index);
      low.set(n, index);
      index++;
      stack.push(n);
      onStack.add(n);
      work.push({ node: n, next: 0, succ: g.outNeighbors(n) });
    };
    enter(root);
    while (work.length) {
      const top = work[work.length - 1];
      if (top.next < top.succ.length) {
        const w = top.succ[top.next++];
        if (!idx.has(w)) enter(w);
        else if (onStack.has(w)) low.set(top.node, Math.min(low.get(top.node)!, idx.get(w)!));
        continue;
      }
      work.pop();
      if (work.length) {
        const parent = work[work.length - 1].node;
        low.set(parent, Math.min(low.get(parent)!, low.get(top.node)!));
      }
      if (low.get(top.node) === idx.get(top.node)) {
        const comp: string[] = [];
        let w: string;
        do {
          w = stack.pop()!;
          onStack.delete(w);
          comp.push(w);
        } while (w !== top.node);
        if (comp.length > 1 || g.hasEdge(top.node, top.node)) cycles.push(comp.reverse());
      }
    }
  };

  for (const n of g.nodes()) if (!idx.has(n)) visit(n);
  return cycles;
}
