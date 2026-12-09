import { describe, expect, it } from "vitest";
import { A11Y_DEFAULTS, applyA11y, shouldReduceMotion } from "./store";

describe("a11y settings", () => {
  it("applies settings as data attributes on <html>", () => {
    const root = document.documentElement;
    applyA11y({ textSize: 130, highContrast: true, motion: "reduce", easyFont: true, simpleView: true }, root);
    expect(root.dataset).toMatchObject({ textSize: "130", contrast: "high", motion: "reduced", font: "easy", view: "simple" });

    applyA11y(A11Y_DEFAULTS, root);
    expect(root.dataset.textSize).toBe("100");
    expect(root.dataset.contrast).toBeUndefined();
    expect(root.dataset.motion).toBeUndefined();
    expect(root.dataset.font).toBeUndefined();
    expect(root.dataset.view).toBeUndefined();

    applyA11y({ ...A11Y_DEFAULTS, motion: "full" }, root);
    expect(root.dataset.motion).toBe("full");
  });

  it("overrides the OS motion preference both ways", () => {
    expect(shouldReduceMotion({ motion: "system", simpleView: false }, true)).toBe(true);
    expect(shouldReduceMotion({ motion: "full", simpleView: false }, true)).toBe(false);
    expect(shouldReduceMotion({ motion: "reduce", simpleView: false }, false)).toBe(true);
    expect(shouldReduceMotion({ motion: "full", simpleView: true }, false)).toBe(true);
  });
});
