// Lists the models available to the keys in .env.local (Step 0, item 6). Never prints keys.
// Usage: node scripts/list-models.mjs
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const { GEMINI_API_KEY, GROQ_API_KEY } = process.env;

async function gemini() {
  if (!GEMINI_API_KEY) return console.log("Gemini: GEMINI_API_KEY missing in .env.local");
  const models = [];
  let pageToken = "";
  do {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000${pageToken ? `&pageToken=${pageToken}` : ""}`;
    // Key in a header, not the URL, so it never lands in logs.
    const res = await fetch(url, { headers: { "x-goog-api-key": GEMINI_API_KEY } });
    if (!res.ok) return console.log(`Gemini: HTTP ${res.status}`);
    const json = await res.json();
    models.push(...(json.models ?? []));
    pageToken = json.nextPageToken ?? "";
  } while (pageToken);
  console.log(`\nGemini (${models.length} models)`);
  for (const m of models) {
    console.log(`  ${m.name.replace(/^models\//, "").padEnd(48)} ${(m.supportedGenerationMethods ?? []).join(",")}`);
  }
}

async function groq() {
  if (!GROQ_API_KEY) return console.log("Groq: GROQ_API_KEY missing in .env.local");
  const res = await fetch("https://api.groq.com/openai/v1/models", {
    headers: { Authorization: `Bearer ${GROQ_API_KEY}` },
  });
  if (!res.ok) return console.log(`Groq: HTTP ${res.status}`);
  const json = await res.json();
  const models = (json.data ?? []).sort((a, b) => a.id.localeCompare(b.id));
  console.log(`\nGroq (${models.length} models)`);
  for (const m of models) {
    console.log(`  ${m.id.padEnd(48)} ${String(m.owned_by ?? "").padEnd(16)} ctx=${m.context_window ?? "?"} active=${m.active ?? "?"}`);
  }
}

await gemini();
await groq();
