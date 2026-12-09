import { describe, expect, it } from "vitest";
import { makeFixtureRun, type Plan } from "@/lib/contracts";
import { csvCell, foldLine, toCsv, toIcs } from "./export";

const plan = (): Plan => {
  const p = structuredClone(makeFixtureRun(new Date("2026-12-09T06:00:00Z")).plan);
  p.createdAt = "2026-12-09T05:00:00.000Z";
  p.input = { ...p.input, date: "2026-12-30", startTime: "09:00", endTime: "20:00", days: 1, title: "Annual fest, Hyderabad; 2026" };
  p.checklist = [
    { id: "t1", title: 'Book "main" stage, sound', category: "Venue", ownerRole: "Venue lead", durationDays: 2, dependsOn: [], priority: "high", dueDate: "2026-12-20", status: "todo", rationale: "x" },
    { id: "t2", title: "=HYPERLINK(\"x\")", category: "Marketing", ownerRole: "PR", durationDays: 1, dependsOn: [], priority: "low", dueDate: "2026-12-18", status: "done", rationale: "x" },
    { id: "t3", title: "No date yet", category: "Misc", ownerRole: "Anyone", durationDays: 1, dependsOn: [], priority: "medium", status: "doing", rationale: "x" },
    {
      id: "t4",
      title: "Arrange a sign-language interpreter and live captions for the inauguration, prize distribution and all main-stage talks",
      category: "Accessibility",
      ownerRole: "Access lead",
      durationDays: 3,
      dependsOn: [],
      priority: "high",
      dueDate: "2026-12-22",
      status: "todo",
      rationale: "x",
    },
  ];
  return p;
};

describe("toCsv", () => {
  it("starts with a UTF-8 BOM, uses CRLF and English headers", () => {
    const csv = toCsv(plan(), "en");
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).split("\r\n")[0]).toBe("Task,Owner,Priority,Due date,Status,Category");
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(csv.replace(/\r\n/g, "")).not.toMatch(/\n/);
  });

  it("escapes commas and quotes, neutralises formulas, sorts by due date", () => {
    const rows = toCsv(plan(), "en").slice(1).trim().split("\r\n");
    expect(rows[1]).toBe(`'=HYPERLINK(""x""),PR,Low,2026-12-18,Done,Marketing`.replace(`'=HYPERLINK(""x"")`, `"'=HYPERLINK(""x"")"`));
    expect(rows[2]).toBe(`"Book ""main"" stage, sound",Venue lead,High,2026-12-20,To do,Venue`);
    expect(rows.at(-1)).toBe("No date yet,Anyone,Medium,,In progress,Misc");
  });

  it("localizes headers and values, and uses translated task text when present", () => {
    const p = plan();
    p.translations = { te: { "checklist.t1.title": "ప్రధాన వేదిక బుక్ చేయండి" } };
    const te = toCsv(p, "te").slice(1).split("\r\n");
    expect(te[0]).toBe("పని,బాధ్యులు,ప్రాధాన్యత,గడువు తేదీ,స్థితి,వర్గం");
    expect(te[2]).toBe("ప్రధాన వేదిక బుక్ చేయండి,Venue lead,అధిక,2026-12-20,చేయాలి,Venue");
    expect(toCsv(p, "hi").slice(1).split("\r\n")[0]).toBe("कार्य,ज़िम्मेदार,प्राथमिकता,नियत तिथि,स्थिति,श्रेणी");
  });

  it("csvCell leaves plain text alone", () => {
    expect(csvCell("Hire DJ")).toBe("Hire DJ");
    expect(csvCell("-5 chairs")).toBe("'-5 chairs");
  });
});

describe("toIcs", () => {
  const unfold = (s: string) => s.replace(/\r\n /g, "");

  it("uses CRLF only and folds every line to ≤ 75 octets", () => {
    const ics = toIcs(plan(), "te");
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics).toMatch(/\r\n /); // something was folded
  });

  it("has the event in UTC (IST − 5:30) and one all-day event per dated task", () => {
    const ics = unfold(toIcs(plan(), "en"));
    expect(ics).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
    expect(ics).toContain("DTSTART:20261230T033000Z");
    expect(ics).toContain("DTEND:20261230T143000Z");
    expect(ics).toContain("DTSTAMP:20261209T050000Z");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4); // event + 3 dated tasks
    expect(ics).toContain("UID:plan_fixture_college_fest.t1@trivega-sutra");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261220\r\nDTEND;VALUE=DATE:20261221");
    expect(ics.trim().endsWith("END:VCALENDAR")).toBe(true);
  });

  it("escapes commas, semicolons and newlines in text", () => {
    const ics = unfold(toIcs(plan(), "en"));
    expect(ics).toContain("SUMMARY:Annual fest\\, Hyderabad\\; 2026");
    expect(ics).toContain("SUMMARY:Due: Book \"main\" stage\\, sound");
    expect(ics).toMatch(/DESCRIPTION:Guests: \d+\\nBudget: ₹/);
  });

  it("unfolds back to the original long line", () => {
    const ics = unfold(toIcs(plan(), "en"));
    expect(ics).toContain("SUMMARY:Due: Arrange a sign-language interpreter and live captions for the inauguration\\, prize distribution and all main-stage talks");
  });

  it("never splits a multi-byte character when folding", () => {
    const line = "SUMMARY:" + "తెలుగు".repeat(20);
    const folded = foldLine(line);
    expect(folded.replace(/\r\n /g, "")).toBe(line);
    for (const part of folded.split("\r\n")) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
  });
});
