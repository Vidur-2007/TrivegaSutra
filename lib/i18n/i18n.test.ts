import { describe, expect, it } from "vitest";
import { en } from "./en";
import { hi } from "./hi";
import { te } from "./te";
import { translate } from "./index";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("i18n dictionaries", () => {
  const keys = Object.keys(en).sort();

  it.each([
    ["hi", hi],
    ["te", te],
  ])("%s has exactly the English keys", (_, dict) => {
    expect(Object.keys(dict).sort()).toEqual(keys);
  });

  it.each([
    ["hi", hi],
    ["te", te],
  ])("%s has no empty strings and keeps every placeholder", (_, dict) => {
    for (const k of keys) {
      const v = (dict as Record<string, string>)[k];
      expect(v.trim(), k).not.toBe("");
      expect(placeholders(v), k).toEqual(placeholders((en as Record<string, string>)[k]));
    }
  });

  it("interpolates params", () => {
    expect(translate("en", "room.round", { n: 2 })).toBe("Round 2 of 3");
    expect(translate("hi", "room.round", { n: 2 })).toBe("दौर 2 / 3");
  });
});

describe("failureText", () => {
  it("translates known failure codes and keeps the server message otherwise", async () => {
    const { failureText } = await import("./failure");
    const { translate } = await import("./index");
    const t = (k: Parameters<typeof translate>[1]) => translate("te", k);
    expect(failureText(t, "llm_failed", "The AI models did not return a usable answer.")).toBe(translate("te", "error.llm_failed"));
    expect(failureText(t, "some_new_code", "Server says no.")).toBe("Server says no.");
  });
});
