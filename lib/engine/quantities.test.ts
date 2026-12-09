import { describe, expect, it } from "vitest";
import { QuantitiesSchema } from "@/lib/contracts";
import { computeQuantities } from "./quantities";
import { festInput, testPlaybook } from "./__tests__/fixtures";

describe("computeQuantities", () => {
  it("matches hand-computed values for a 500-guest college fest (09:00–20:00, 4 wheelchair users)", () => {
    // 11 h → 2 meals; 500 × 2 × 1.1 = 1 100 portions; water 500 × 0.25 × 11 = 1 375 L;
    // accessible 4 + 5 = 9; chairs 300 + 9 = 309; tables ⌈309 / 8⌉ = 39; volunteers 500 / 25 = 20;
    // first aid ⌈500 / 250⌉ = 2; dustbins 500 / 50 = 10
    const q = computeQuantities(festInput(), testPlaybook);
    expect(q).toMatchObject({
      foodPortions: 1100,
      waterLitres: 1375,
      accessibleSeats: 9,
      chairs: 309,
      tables: 39,
      volunteers: 20,
      firstAidKits: 2,
      dustbins: 10,
    });
    expect(QuantitiesSchema.safeParse(q).success).toBe(true);
  });

  it("states the rule for every quantity and labels it a planning estimate", () => {
    const q = computeQuantities(festInput(), testPlaybook);
    expect(q.notes).toHaveLength(8);
    for (const note of q.notes) expect(note).toMatch(/planning estimate/);
    expect(q.notes[0]).toContain("500 guests × 2 meals");
  });

  it("applies minimums for small, short events", () => {
    const q = computeQuantities({ ...festInput(), guests: 12, startTime: "18:00", endTime: "20:00", accessibility: { wheelchairUsers: 0, hearingSupport: false, visualSupport: false, quietRoom: false } }, testPlaybook);
    expect(q.volunteers).toBe(2);
    expect(q.firstAidKits).toBe(1);
    expect(q.dustbins).toBe(1);
    expect(q.foodPortions).toBe(0); // 2 h → 0 meals in the test playbook
    expect(q.waterLitres).toBe(12); // 12 × 0.25 × 2 = 6, raised to 1 L per guest per day
    expect(q.accessibleSeats).toBe(1);
  });

  it("scales meals and water with days", () => {
    const q = computeQuantities({ ...festInput(), days: 2 }, testPlaybook);
    expect(q.foodPortions).toBe(2200);
    expect(q.waterLitres).toBe(2750);
  });
});
