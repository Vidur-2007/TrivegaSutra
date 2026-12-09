import { describe, expect, it } from "vitest";
import { collect, TARGETS } from "@/lib/agents/scripts/bundle-text";
import { makeCollegeFestInput } from "@/lib/contracts";
import { GUIDE_FILES } from "./guides/bundle.generated";
import embeddings from "./embeddings.json";
import { docHash, getPlaybook, knowledgeDocs, listPlaybooks, playbookExcerpt, retrieve, retrieveHybrid, rrf } from "./index";

describe("playbooks", () => {
  it("parse with the contract schema and label every number as a planning rule of thumb", () => {
    const pbs = listPlaybooks();
    expect(pbs.map((p) => p.eventType).sort()).toEqual(["birthday", "college_fest", "conference", "corporate", "generic", "wedding", "workshop"]);
    for (const pb of pbs) {
      expect(pb.notes.join(" ")).toMatch(/planning rule of thumb/);
      for (const c of pb.budgetCategories) {
        expect(c.note).toMatch(/planning rule of thumb/);
        expect(c.perGuestMin).toBeLessThanOrEqual(c.perGuestTypical);
        expect(c.perGuestTypical).toBeLessThanOrEqual(c.perGuestMax);
      }
      const taskIds = new Set(pb.tasks.map((t) => t.id));
      for (const t of pb.tasks) for (const d of t.dependsOn) expect(taskIds.has(d)).toBe(true);
      if (pb.cateringCategory) expect(pb.budgetCategories.some((c) => c.category === pb.cateringCategory)).toBe(true);
    }
  });

  it("falls back to the generic playbook for types without their own", () => {
    expect(getPlaybook("wedding").id).toBe("pb-wedding");
    expect(getPlaybook("conference").id).toBe("pb-conference");
    expect(getPlaybook("corporate").id).toBe("pb-corporate");
    expect(getPlaybook("custom").id).toBe("pb-generic");
    expect(getPlaybook("college_fest").id).toBe("pb-college_fest");
  });

  it("keeps the hero sample feasible: playbook minimums fit inside the budget after contingency", () => {
    const input = makeCollegeFestInput(new Date("2026-12-09"));
    const pb = getPlaybook(input.eventType);
    const minimum = pb.budgetCategories.reduce((s, c) => s + c.perGuestMin * input.guests, 0);
    const available = input.budget * (1 - Math.max(0.05, pb.contingencyPct));
    expect(minimum).toBeLessThan(available);
    // ...while the typical spend is over budget, so a first draft that copies typical values gets a real objection
    const typical = pb.budgetCategories.reduce((s, c) => s + c.perGuestTypical * input.guests, 0);
    expect(typical).toBeGreaterThan(available);
  });

  it("renders an excerpt with ranges scaled to the guest count", () => {
    const text = playbookExcerpt(getPlaybook("college_fest"), 500);
    expect(text).toMatch(/planning rules of thumb/);
    expect(text).toMatch(/Catering: ₹120 \/ ₹180 \/ ₹300 → for 500 guests ₹60,000 to ₹1,50,000/);
  });
});

describe("retrieval", () => {
  it("finds the accessibility and crowd guides for a large fest with wheelchair users", () => {
    const hits = retrieve("college fest wheelchair ramp hearing interpreter crowd stage");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.length).toBeLessThanOrEqual(4);
    expect(hits.some((h) => h.id.startsWith("guide:accessible-events"))).toBe(true);
  });

  it("finds weather guidance for an outdoor rain query", () => {
    expect(retrieve("outdoor rain tent monsoon")[0].id).toMatch(/outdoor-weather/);
  });
});

describe("hybrid retrieval (RRF, k = 60)", () => {
  it("fuses ranked lists: a document high in both lists wins", () => {
    const fused = rrf([["a", "b", "c"], ["b", "c", "a"]]);
    expect(fused[0].id).toBe("b");
    expect(fused[0].score).toBeCloseTo(1 / 61 + 1 / 62, 10);
  });

  it("has a current vector for every document (re-run lib/knowledge/scripts/embed.ts after editing knowledge)", () => {
    const stored = new Map((embeddings as { docs: { id: string; hash: string; vector: number[] }[] }).docs.map((d) => [d.id, d]));
    for (const doc of knowledgeDocs()) {
      expect(stored.get(doc.id)?.hash, doc.id).toBe(docHash(doc));
      expect(stored.get(doc.id)?.vector).toHaveLength(256);
    }
  });

  it("lifts a semantic match that keyword search misses", async () => {
    // a query vector equal to the stored vector of the vendor-cancellation section
    const target = (embeddings as { docs: { id: string; vector: number[] }[] }).docs.find((d) => d.id.startsWith("guide:vendor-lead-times") && d.id.endsWith("#2"))!;
    const hits = await retrieveHybrid("caterer pulled out yesterday", 4, { queryVector: target.vector });
    expect(hits.map((h) => h.id)).toContain(target.id);
  });

  it("falls back to keyword search without a query vector", async () => {
    const q = "outdoor rain tent monsoon";
    expect(await retrieveHybrid(q, 4, { queryVector: null })).toEqual(retrieve(q, 4));
  });
});

describe("guide bundle", () => {
  it("is in sync with lib/knowledge/guides/*.md (re-run lib/agents/scripts/bundle-text.ts)", () => {
    const t = TARGETS.find((x) => x.dir === "lib/knowledge/guides")!;
    expect(GUIDE_FILES).toEqual(collect(t.dir, t.skip));
  });
});
