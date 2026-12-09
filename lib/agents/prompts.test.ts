import { describe, expect, it } from "vitest";
import { PROMPT_FILES } from "./prompts/bundle.generated";
import { loadPrompt, PROMPT_NAMES, renderPrompt, renderTemplate } from "./prompts";
import { collect, TARGETS } from "./scripts/bundle-text";

describe("agent prompts", () => {
  it.each(PROMPT_NAMES)("%s has a header and the sections in order", (name) => {
    const p = loadPrompt(name);
    expect(p.version).toBeGreaterThanOrEqual(1);
    expect(p.role.length).toBeGreaterThan(5);
    expect(p.output.length).toBeGreaterThan(5);
    const order = ["## Role", "## Inputs", "## Output", "## Rules", "## Example"].map((h) => p.body.indexOf(h));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("renders placeholders and refuses missing values", () => {
    expect(renderTemplate("Round {{round}} of {{ maxRounds }}", { round: 2, maxRounds: 3 })).toBe("Round 2 of 3");
    expect(() => renderTemplate("Hi {{who}}", {})).toThrow(/who/);
    expect(renderPrompt("devils-advocate", { round: 1, maxRounds: 3 }).text).toMatch(/review round 1 of at most 3/);
  });

  it("bundle is in sync with lib/agents/prompts/*.md (re-run lib/agents/scripts/bundle-text.ts)", () => {
    const t = TARGETS.find((x) => x.dir === "lib/agents/prompts")!;
    expect(PROMPT_FILES).toEqual(collect(t.dir, t.skip));
    expect(Object.keys(PROMPT_FILES).sort()).toEqual([...PROMPT_NAMES].sort());
  });
});
