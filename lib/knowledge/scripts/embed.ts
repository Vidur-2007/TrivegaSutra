/**
 * Embeds every knowledge document (guide sections + playbooks) and writes
 * lib/knowledge/embeddings.json (< 1 MB). Rerun after editing a guide or playbook; documents whose
 * text changed are detected by hash and hybrid retrieval ignores stale vectors.
 *
 *   npx tsx --env-file=.env --conditions=react-server lib/knowledge/scripts/embed.ts
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { EMBED_DIMS, embedModelId, embeddingsConfigured, embedTexts } from "@/lib/llm/embed";
import { docHash, knowledgeDocs } from "../index";

(async () => {
  if (!embeddingsConfigured()) {
    console.error("GEMINI_API_KEY and MODEL_GEMINI_EMBED must be set (in .env or .env.local).");
    process.exit(1);
  }
  const docs = knowledgeDocs();
  const vectors = await embedTexts(docs.map((d) => `${d.title}\n${d.text}`));
  const out = {
    model: embedModelId(),
    dims: EMBED_DIMS,
    createdAt: new Date().toISOString(),
    docs: docs.map((d, i) => ({ id: d.id, hash: docHash(d), vector: vectors[i].map((x) => Math.round(x * 1e4) / 1e4) })),
  };
  const file = join(process.cwd(), "lib/knowledge/embeddings.json");
  const json = JSON.stringify(out);
  writeFileSync(file, json);
  console.log(`${docs.length} documents, ${EMBED_DIMS} dims, ${(json.length / 1024).toFixed(0)} KB → lib/knowledge/embeddings.json`);
})();
