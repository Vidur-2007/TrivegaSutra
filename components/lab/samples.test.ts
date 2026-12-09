import { describe, expect, it } from "vitest";
import { parseNums } from "@/lib/datasci";
import { SAMPLE, parseChannels, parseExpenses, parseRates, parseVolunteers, sampleSegments } from "./samples";

describe("Data Lab sample parsers", () => {
  it("parses channels and expenses, skipping malformed lines", () => {
    expect(parseChannels("Instagram 64, WhatsApp 41, junk")).toEqual({ Instagram: 64, WhatsApp: 41 });
    expect(parseExpenses("Sound 18000\nno amount\n Decor 22000 ")).toEqual([
      { category: "Sound", amount: 18000 },
      { category: "Decor", amount: 22000 },
    ]);
  });

  it("parses volunteers and pads their times", () => {
    const [asha] = parseVolunteers("Asha: activity, setup 8:00-14:00\nbad line");
    expect(asha).toEqual({ name: "Asha", skills: ["activity", "setup"], from: "08:00", to: "14:00" });
    expect(parseVolunteers(SAMPLE.volunteers)).toHaveLength(4);
  });

  it("accepts no-show rates as fractions or percentages", () => {
    expect(parseRates("0.12, 18, 15", parseNums)).toEqual([0.12, 0.18, 0.15]);
  });

  it("splits registrations into segments that add up", () => {
    for (const n of [0, 1, 7, 575]) {
      expect(sampleSegments(n).reduce((t, s) => t + s.registered, 0)).toBe(n);
    }
  });
});
