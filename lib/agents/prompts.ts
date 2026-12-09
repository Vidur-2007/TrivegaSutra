/**
 * Prompt files (spec 03 §4): `lib/agents/prompts/<name>.md`, each starting with a header
 * (`version`, `role`, `output`), loaded at runtime and rendered with a tiny {{placeholder}} renderer.
 */
import { readBundledText } from "@/lib/knowledge/text-files";
import { PROMPT_FILES } from "./prompts/bundle.generated";

export const PROMPT_NAMES = [
  "guard",
  "mastermind",
  "workhorse-schedule",
  "workhorse-budget",
  "workhorse-checklist",
  "workhorse-risks",
  "devils-advocate",
  "replan",
  "parser",
  "translator",
] as const;
export type PromptName = (typeof PROMPT_NAMES)[number];

export type PromptFile = { name: string; version: number; role: string; output: string; body: string };

/** Parses a prompt file: a header block (version, role, output), a blank line, then the body; throws when the header is incomplete. */
export function parsePrompt(name: string, text: string): PromptFile {
  const [head, ...rest] = text.split(/\n\s*\n/);
  const meta: Record<string, string> = {};
  for (const line of head.split("\n")) {
    const m = line.match(/^(\w+):\s*(.+)$/);
    if (m) meta[m[1]] = m[2].trim();
  }
  const version = Number(meta.version);
  if (!Number.isInteger(version) || !meta.role || !meta.output) {
    throw new Error(`Prompt ${name} is missing its header (version, role, output)`);
  }
  return { name, version, role: meta.role, output: meta.output, body: rest.join("\n\n").trim() };
}

/** Loads a bundled prompt by name. */
export function loadPrompt(name: PromptName): PromptFile {
  return parsePrompt(name, readBundledText("lib/agents/prompts", name, PROMPT_FILES));
}

/** Replaces {{key}}; throws on a placeholder without a value so a broken prompt never ships silently. */
export function renderTemplate(template: string, vars: Record<string, string | number>): string {
  const missing = new Set<string>();
  const out = template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => {
    if (!(key in vars)) {
      missing.add(key);
      return "";
    }
    return String(vars[key]);
  });
  if (missing.size > 0) throw new Error(`Missing prompt values: ${[...missing].join(", ")}`);
  return out;
}

/** Renders a prompt, replacing {{var}} placeholders; returns the text and prompt version. */
export function renderPrompt(name: PromptName, vars: Record<string, string | number> = {}): { text: string; version: number } {
  const p = loadPrompt(name);
  return { text: renderTemplate(p.body, vars), version: p.version };
}
