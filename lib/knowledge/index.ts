/**
 * Knowledge for the agents (spec 03 §5): event playbooks and short guides, with keyword
 * retrieval (MiniSearch). Embeddings + hybrid RRF come in phase 2; keyword search is the fallback.
 * Every number in a playbook is a planning rule of thumb, never an official standard.
 */
import MiniSearch from "minisearch";
import { PlaybookSchema, type EventType, type Playbook } from "@/lib/contracts";
import { GUIDE_FILES } from "./guides/bundle.generated";
import birthday from "./playbooks/birthday.json";
import collegeFest from "./playbooks/college_fest.json";
import generic from "./playbooks/generic.json";
import workshop from "./playbooks/workshop.json";
import { readBundledText } from "./text-files";

const PLAYBOOKS: Record<string, Playbook> = Object.fromEntries(
  [collegeFest, workshop, birthday, generic].map((raw) => {
    const pb = PlaybookSchema.parse(raw);
    return [pb.eventType, pb];
  }),
);

/** The playbook for an event type; types without their own playbook use the generic one. */
export function getPlaybook(eventType: EventType | "generic"): Playbook {
  return PLAYBOOKS[eventType] ?? PLAYBOOKS.generic;
}

export function listPlaybooks(): Playbook[] {
  return Object.values(PLAYBOOKS);
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** Compact text of a playbook for prompts. Ranges are labelled as planning rules of thumb. */
export function playbookExcerpt(pb: Playbook, guests?: number): string {
  const lines = [
    `Playbook ${pb.id} — ${pb.title} (all numbers are planning rules of thumb, not official standards)`,
    `Setup ${pb.setupMinutes} min before opening; teardown ${pb.teardownMinutes} min after; ${pb.bufferMinutes} min buffer between items in a space.`,
    "Typical schedule blocks:",
    ...pb.scheduleBlocks.map((b) => `- ${b.title} (${b.kind}, ~${b.durationMin} min${b.space ? `, ${b.space}` : ""})`),
    "Budget categories (per guest min / typical / max):",
    ...pb.budgetCategories.map(
      (c) =>
        `- ${c.category}: ${inr(c.perGuestMin)} / ${inr(c.perGuestTypical)} / ${inr(c.perGuestMax)}` +
        (guests ? ` → for ${guests} guests ${inr(c.perGuestMin * guests)} to ${inr(c.perGuestMax * guests)}` : "") +
        (c.priority ? ` (priority ${c.priority})` : ""),
    ),
    `Contingency at least ${Math.round(Math.max(0.05, pb.contingencyPct) * 100)} % of the total.`,
    "Typical tasks:",
    ...pb.tasks.map((t) => `- ${t.id}: ${t.title} [${t.category}; ${t.ownerRole}; ${t.durationDays} d]`),
    "Typical risks:",
    ...pb.risks.map((r) => `- ${r.title} → ${r.mitigation}`),
    "Permissions to consider:",
    ...pb.permissions.map((p) => `- ${p}`),
  ];
  return lines.join("\n");
}

// ───────────────────────────── retrieval ─────────────────────────────

export type KnowledgeDoc = { id: string; title: string; text: string; kind: "guide" | "playbook" };
export type RetrievalHit = { id: string; title: string; score: number; text: string };

export const GUIDE_NAMES = Object.keys(GUIDE_FILES);

/** Guides split into sections at `## ` headings, plus one document per playbook. */
export function knowledgeDocs(): KnowledgeDoc[] {
  const docs: KnowledgeDoc[] = [];
  for (const name of GUIDE_NAMES) {
    const text = readBundledText("lib/knowledge/guides", name, GUIDE_FILES);
    const guideTitle = text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? name;
    const sections = text.split(/\n(?=##\s)/);
    sections.forEach((sec, i) => {
      const heading = sec.match(/^##\s+(.+)$/m)?.[1]?.trim();
      docs.push({
        id: `guide:${name}#${i}`,
        title: heading ? `${guideTitle} — ${heading}` : guideTitle,
        text: sec.replace(/^#{1,2}\s+.+$/gm, "").trim(),
        kind: "guide",
      });
    });
  }
  for (const pb of listPlaybooks()) {
    docs.push({
      id: `playbook:${pb.id}`,
      title: pb.title,
      text: [pb.description ?? "", ...pb.permissions, ...pb.risks.map((r) => `${r.title}. ${r.mitigation}`)].join("\n"),
      kind: "playbook",
    });
  }
  return docs;
}

let index: MiniSearch<KnowledgeDoc> | null = null;
let byId: Map<string, KnowledgeDoc> | null = null;

function getIndex() {
  if (!index) {
    const docs = knowledgeDocs();
    index = new MiniSearch<KnowledgeDoc>({ fields: ["title", "text"], storeFields: ["title"], idField: "id" });
    index.addAll(docs);
    byId = new Map(docs.map((d) => [d.id, d]));
  }
  return { index, byId: byId! };
}

/** Keyword search over guides and playbooks; top `k` hits (spec: top 4). */
export function retrieve(query: string, k = 4): RetrievalHit[] {
  const { index: ix, byId: docs } = getIndex();
  const results = ix.search(query, { prefix: true, fuzzy: 0.2, boost: { title: 2 }, combineWith: "OR" });
  return results.slice(0, k).map((r) => {
    const doc = docs.get(String(r.id))!;
    return { id: doc.id, title: doc.title, score: Math.round(r.score * 100) / 100, text: doc.text };
  });
}
