/**
 * Gemini embeddings for hybrid retrieval (spec 03 §5). Server-only: uses the API key, sent in a
 * header (never in the URL, so it cannot reach a log line). Vectors are cut to EMBED_DIMS and
 * renormalised (the model is trained so that leading dimensions carry the meaning).
 */
import "server-only";
import { z } from "zod";
import { LruCache, hashKey } from "./cache";
import { apiKey } from "./env";

export const EMBED_DIMS = 256;
const BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 4_000;

const Values = z.object({ values: z.array(z.number()) });
const BatchResponse = z.object({ embeddings: z.array(Values) });
const SingleResponse = z.object({ embedding: Values });

export type EmbedTask = "RETRIEVAL_QUERY" | "RETRIEVAL_DOCUMENT";

/** The configured embedding model id, or "" when unset. */
export const embedModelId = (): string => process.env.MODEL_GEMINI_EMBED?.trim() ?? "";
/** True when both the Gemini key and the embedding model are configured. */
export const embeddingsConfigured = (): boolean => apiKey("gemini") !== "" && embedModelId() !== "";

/** Truncates a vector to `dims` and scales it to unit length (a zero vector stays zero). */
export function normalize(v: number[], dims = EMBED_DIMS): number[] {
  const cut = v.slice(0, dims);
  const norm = Math.hypot(...cut) || 1;
  return cut.map((x) => x / norm);
}

/** Dot product of two unit vectors (their cosine similarity). */
export const cosine = (a: number[], b: number[]): number => a.reduce((s, x, i) => s + x * (b[i] ?? 0), 0);

async function post(path: string, body: unknown, signal?: AbortSignal): Promise<unknown> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  const res = await fetch(`${BASE}/${embedModelId()}:${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": apiKey("gemini") },
    body: JSON.stringify(body),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!res.ok) throw new Error(`embedding request failed with status ${res.status}`);
  return res.json();
}

/** Embeds many texts (documents) in batches of 50. */
export async function embedTexts(texts: string[], task: EmbedTask = "RETRIEVAL_DOCUMENT"): Promise<number[][]> {
  const model = `models/${embedModelId()}`;
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 50) {
    const batch = texts.slice(i, i + 50);
    const json = BatchResponse.parse(
      await post("batchEmbedContents", {
        requests: batch.map((text) => ({ model, content: { parts: [{ text }] }, taskType: task, outputDimensionality: EMBED_DIMS })),
      }),
    );
    out.push(...json.embeddings.map((e) => normalize(e.values)));
  }
  return out;
}

const queryCache = new LruCache<number[]>(200);

/** One query vector, cached; null when embeddings are not configured or the call fails. */
export async function embedQuery(text: string, signal?: AbortSignal): Promise<number[] | null> {
  if (!embeddingsConfigured()) return null;
  const key = hashKey("q", embedModelId(), text);
  const hit = queryCache.get(key);
  if (hit) return hit;
  try {
    const json = SingleResponse.parse(
      await post("embedContent", { content: { parts: [{ text }] }, taskType: "RETRIEVAL_QUERY", outputDimensionality: EMBED_DIMS }, signal),
    );
    const v = normalize(json.embedding.values);
    queryCache.set(key, v);
    return v;
  } catch {
    return null; // keyword search still answers
  }
}
