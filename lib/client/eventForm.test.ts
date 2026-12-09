import { describe, expect, it } from "vitest";
import { EventInputSchema, makeSampleInputs } from "@/lib/contracts";
import { EMPTY_FORM, fromEventInput, toEventInput, validateForm } from "./eventForm";

const today = "2026-12-09";

describe("event form validation", () => {
  it("flags required fields on an empty form", () => {
    const e = validateForm(EMPTY_FORM, today);
    expect(e).toMatchObject({ eventType: "err.required", date: "err.required", guests: "err.required", budget: "err.required" });
  });

  it("flags a past date, end before start, zero guests and zero budget", () => {
    const e = validateForm({ ...EMPTY_FORM, eventType: "workshop", date: "2026-12-01", startTime: "18:00", endTime: "09:00", guests: "0", budget: "0" }, today);
    expect(e).toEqual({ date: "err.datePast", endTime: "err.endBeforeStart", guests: "err.guests", budget: "err.budget" });
  });

  it("enforces caps", () => {
    const e = validateForm({ ...EMPTY_FORM, eventType: "workshop", date: today, guests: "20001", budget: "1000000001", preferences: "x".repeat(501) }, today);
    expect(e).toMatchObject({ guests: "err.guestsMax", budget: "err.budgetMax", preferences: "err.tooLong" });
  });

  it("round-trips every sample chip into a valid EventInput", () => {
    for (const s of Object.values(makeSampleInputs(new Date(2026, 11, 9)))) {
      const v = fromEventInput(s);
      expect(validateForm(v, today)).toEqual({});
      const input = EventInputSchema.parse(toEventInput(v, "te"));
      expect(input.guests).toBe(s.guests);
      expect(input.budget).toBe(s.budget);
      expect(input.language).toBe("te");
    }
  });

  it("accepts formatted budget text", () => {
    const v = { ...fromEventInput(makeSampleInputs(new Date(2026, 11, 9)).college_fest), budget: "2,00,000" };
    expect(toEventInput(v, "en").budget).toBe(200000);
  });
});

describe("mergeParsed", () => {
  it("takes valid parsed values, reports which fields changed, and ignores junk", async () => {
    const { mergeParsed, EMPTY_FORM: E } = await import("./eventForm");
    const { values, filled } = mergeParsed(E, {
      eventType: "college_fest",
      guests: 120,
      budget: 60000.4,
      date: "2026-12-20",
      days: 9,
      accessibility: { wheelchairUsers: 2, hearingSupport: false, visualSupport: false, quietRoom: false },
    });
    expect(values).toMatchObject({ eventType: "college_fest", guests: "120", budget: "60000", date: "2026-12-20", days: 1, wheelchairUsers: 2 });
    expect(filled.sort()).toEqual(["budget", "date", "eventType", "guests", "wheelchairUsers"]);
  });
});
