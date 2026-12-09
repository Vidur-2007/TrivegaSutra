/**
 * Sample inputs for the Data Lab (labelled "Sample input" on screen) and the parsers that turn
 * the organiser's typed text into model inputs. A plan does not hold registrations, vendor
 * history, feedback or incident logs, so these start as clearly marked examples.
 */
import type { EngagementRow, Expense, Segment, VendorHist, Volunteer } from "@/lib/datasci";

export const SAMPLE = {
  noShowHistory: "0.12, 0.18, 0.15",
  dailyRegistrations: "8, 12, 10, 15, 34, 14, 11, 9, 13",
  channels: "Instagram 64, WhatsApp 41, Posters 12, Email 9",
  expenses: "Sound 18000\nDecor 22000\nSound 18000\nPrinting 6000\nStage 95000",
  deliveryDelays: "0, 1, 0, 2, 4, 1, 0, 3",
  volunteers: "Asha: activity, setup 08:00-14:00\nRavi: meal 09:00-18:00\nMeena: ceremony, activity 10:00-18:00\nKiran: setup, teardown 07:00-20:00",
  feedback: [
    "10:05 great opening, loved the band",
    "10:40 registration queue too long",
    "12:50 food was tasty",
    "13:15 lunch queue long and food ran out",
    "13:30 bad delay on stage",
    "15:10 workshop was helpful",
    "16:20 sound was too loud",
  ].join("\n"),
  journeys: "4 1 0 0 2\n5 0 0 1 1\n0 1 3 0 2\n0 0 4 1 1\n0 2 0 4 3\n1 0 0 5 2",
  incidents: [
    "10:05 Sound: mic failed at opening",
    "10:20 Sound: speaker crackling",
    "13:10 Food: counter ran out of plates",
    "13:25 Food: queue blocked exit",
    "18:40 Exit: gate jam",
  ].join("\n"),
} as const;

export const SAMPLE_VENDORS: VendorHist[] = [
  { name: "Caterer A", jobs: 14, late: 3, cancelled: 0, avgRating: 4.3, replyHours: 6 },
  { name: "Caterer B", jobs: 4, late: 0, cancelled: 0, avgRating: 4.8, replyHours: 30 },
  { name: "Sound Co", jobs: 20, late: 6, cancelled: 2, avgRating: 3.9, replyHours: 3 },
];

export const SAMPLE_ENGAGEMENT: EngagementRow[] = [
  { name: "Opening keynote", sessions: 420, workshops: 0, polls: 180, feedback: 60, activities: 0 },
  { name: "Workshop track", sessions: 90, workshops: 75, polls: 40, feedback: 55, activities: 10 },
  { name: "Cultural night", sessions: 350, workshops: 0, polls: 20, feedback: 30, activities: 140 },
];

/** Splits registrations into the three sample groups (50 % paid, 30 % free, the rest unreminded). */
export function sampleSegments(registered: number): Segment[] {
  const paid = Math.round(registered * 0.5);
  const free = Math.round(registered * 0.3);
  return [
    { label: "Paid, reminded", registered: paid, paid: true, reminded: true, daysAhead: 14 },
    { label: "Free, reminded", registered: free, paid: false, reminded: true, daysAhead: 21 },
    { label: "Free, no reminder", registered: registered - paid - free, paid: false, reminded: false, daysAhead: 30 },
  ];
}

const LABEL_AMOUNT = /^(.*?)\s+(\d+)$/;

/** "Instagram 64, WhatsApp 41" → { Instagram: 64, WhatsApp: 41 }. */
export function parseChannels(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const part of text.split(",")) {
    const m = part.trim().match(LABEL_AMOUNT);
    if (m) out[m[1]] = Number(m[2]);
  }
  return out;
}

/** One "Category amount" per line. */
export function parseExpenses(text: string): Expense[] {
  return text
    .split("\n")
    .map((line) => line.trim().match(LABEL_AMOUNT))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ category: m[1], amount: Number(m[2]) }));
}

/** One "Name: skill, skill HH:MM-HH:MM" per line. */
export function parseVolunteers(text: string): Volunteer[] {
  return text
    .split("\n")
    .map((line) => line.match(/^(.*?):\s*(.*?)\s+(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({
      name: m[1],
      skills: m[2].split(",").map((s) => s.trim()),
      from: m[3].padStart(5, "0"),
      to: m[4].padStart(5, "0"),
    }));
}

/** No-show rates typed as 0–1 or as percentages. */
export function parseRates(text: string, parse: (s: string) => number[]): number[] {
  return parse(text).map((x) => (x > 1 ? x / 100 : x));
}
