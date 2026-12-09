/**
 * Knowledge for the agents (spec 03 §5): event playbooks and short guides. Retrieval is hybrid:
 * keyword search (MiniSearch) and embeddings (lib/knowledge/embeddings.json, built by
 * scripts/embed.ts) merged with reciprocal rank fusion (k = 60). Keyword search alone answers when
 * no embedding is available.
 * Every number in a playbook is a planning rule of thumb, never an official standard.
 */
import MiniSearch from "minisearch";
import { createHash } from "node:crypto";
import { z } from "zod";
import { PlaybookSchema, type EventType, type Playbook } from "@/lib/contracts";
import { cosine, embedQuery } from "@/lib/llm/embed";
import { GUIDE_FILES } from "./guides/bundle.generated";
import birthday from "./playbooks/birthday.json";
import collegeFest from "./playbooks/college_fest.json";
import conference from "./playbooks/conference.json";
import corporate from "./playbooks/corporate.json";
import generic from "./playbooks/generic.json";
import wedding from "./playbooks/wedding.json";
import workshop from "./playbooks/workshop.json";
import embeddings from "./embeddings.json";
import { readBundledText } from "./text-files";

const PLAYBOOKS: Record<string, Playbook> = Object.fromEntries(
  [collegeFest, workshop, birthday, conference, wedding, corporate, generic].map((raw) => {
    const pb = PlaybookSchema.parse(raw);
    return [pb.eventType, pb];
  }),
);

/** The playbook for an event type; types without their own playbook use the generic one. */
export function getPlaybook(eventType: EventType | "generic"): Playbook {
  return PLAYBOOKS[eventType] ?? PLAYBOOKS.generic;
}

/** All bundled playbooks, parsed and validated. */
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

// ───────────────────────────── hybrid (RRF) ─────────────────────────────

export const RRF_K = 60;

/** Content hash of a document; a stored vector counts only while its document is unchanged. */
export const docHash = (d: KnowledgeDoc): string =>
  createHash("sha256").update(`${d.title}\n${d.text}`.replace(/\r\n/g, "\n")).digest("hex").slice(0, 16);

/** Shape of embeddings.json, written by scripts/embed.ts. */
export const EmbeddingsFileSchema = z.object({
  model: z.string(),
  dims: z.number(),
  docs: z.array(z.object({ id: z.string(), hash: z.string(), vector: z.array(z.number()) })),
});
let vectors: Map<string, number[]> | null = null;

function storedVectors(): Map<string, number[]> {
  if (!vectors) {
    const { byId: docs } = getIndex();
    vectors = new Map();
    const file = EmbeddingsFileSchema.safeParse(embeddings);
    for (const v of file.success ? file.data.docs : []) {
      const doc = docs.get(v.id);
      if (doc && docHash(doc) === v.hash) vectors.set(v.id, v.vector);
    }
  }
  return vectors;
}

/** Reciprocal rank fusion: score(d) = Σ 1 / (k + rank(d)) over the ranked lists (rank from 1). */
export function rrf(lists: string[][], k = RRF_K): { id: string; score: number }[] {
  const score = new Map<string, number>();
  for (const list of lists) list.forEach((id, i) => score.set(id, (score.get(id) ?? 0) + 1 / (k + i + 1)));
  return [...score.entries()].map(([id, s]) => ({ id, score: s })).sort((a, b) => b.score - a.score);
}

/**
 * Hybrid retrieval: keyword ranks and embedding ranks merged by RRF (k = 60). `queryVector` is for
 * tests; otherwise the query is embedded (cached). Falls back to keyword search alone.
 */
export async function retrieveHybrid(query: string, k = 4, opts: { signal?: AbortSignal; queryVector?: number[] | null } = {}): Promise<RetrievalHit[]> {
  const stored = storedVectors();
  const keyword = retrieve(query, 20);
  const qv = stored.size === 0 ? null : opts.queryVector !== undefined ? opts.queryVector : await embedQuery(query, opts.signal);
  if (!qv) return keyword.slice(0, k);
  const semantic = [...stored.entries()]
    .map(([id, v]) => ({ id, sim: cosine(qv, v) }))
    .sort((a, b) => b.sim - a.sim)
    .slice(0, 20)
    .map((x) => x.id);
  const { byId: docs } = getIndex();
  return rrf([keyword.map((h) => h.id), semantic])
    .slice(0, k)
    .map(({ id, score }) => {
      const doc = docs.get(id)!;
      return { id, title: doc.title, score: Math.round(score * 1e4) / 1e4, text: doc.text };
    });
}
