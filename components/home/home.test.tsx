import { beforeAll, describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { Story } from "./Story";
import { chapterAt, fadeFrames } from "./story/chapters";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  globalThis.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, onchange: null, addListener() {}, removeListener() {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
});

describe("landing story", () => {
  it("maps scroll progress to chapters", () => {
    expect(chapterAt(0)).toEqual({ k: 0, local: 0 });
    expect(chapterAt(0.5).k).toBe(3);
    expect(chapterAt(1)).toEqual({ k: 5, local: 1 });
    expect(fadeFrames(5).op.at(-1)).toBe(1);
  });

  it("renders the chapter index, skip link target, and the static chapters", () => {
    render(<Story />);
    const nav = screen.getByRole("navigation", { name: "Chapters" });
    expect(within(nav).getAllByRole("button")).toHaveLength(5);
    expect(within(nav).getByRole("button", { name: "Go to chapter 4: Three minds" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Skip intro/ })).toBeInTheDocument();
    expect(document.getElementById("story-end")).toHaveAttribute("tabindex", "-1");
    // static variant: five chapter headings plus the hero; the scrub variant has a screen-reader copy
    expect(screen.getAllByRole("heading", { level: 2, name: /small decisions/ })).toHaveLength(2);
    expect(screen.getAllByRole("figure", { name: /lock screen/ }).length).toBeGreaterThan(0);
  });
});

describe("how it works", () => {
  it("lists exactly the engine's rule checks with the same severities", async () => {
    const { CHECK_DEFS } = await import("@/lib/engine/checks");
    const { CHECK_IDS, SEVERITY } = await import("./HowItWorks");
    expect([...CHECK_IDS].sort()).toEqual(Object.keys(CHECK_DEFS).sort());
    for (const [id, def] of Object.entries(CHECK_DEFS)) expect(SEVERITY[id]).toBe(def.severity);
  });

  it("renders agents, checks, models and a pause control for the demo loop", async () => {
    const { HowItWorks } = await import("./HowItWorks");
    render(<HowItWorks />);
    expect(screen.getByRole("heading", { level: 1, name: "How it works" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /The rule checks/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Code on GitHub/ })).toHaveAttribute("rel", "noreferrer");
  });
});
