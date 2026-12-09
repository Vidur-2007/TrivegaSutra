/**
 * Reads the markdown files that ship with the agents (prompts, guides).
 * Runtime first reads the file system (so edits apply without a rebuild); when the file is not
 * present (serverless bundle), it falls back to the generated bundle written by
 * `npx tsx lib/agents/scripts/bundle-text.ts`. A test keeps the bundle in sync with the files.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Normalises Windows line endings to \n. */
export const normalizeText = (s: string): string => s.replace(/\r\n/g, "\n");

/** Reads `dir/name.md` from disk when present, else from the build-time bundle; throws when neither has it. */
export function readBundledText(dir: string, name: string, bundle: Record<string, string>): string {
  try {
    return normalizeText(readFileSync(join(process.cwd(), dir, `${name}.md`), "utf8"));
  } catch {
    const text = bundle[name];
    if (text === undefined) throw new Error(`Missing text file ${dir}/${name}.md`);
    return text;
  }
}
