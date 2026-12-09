import { LIMITS, type EventInput, type EventInputDraft, type EventType, type Language, type VenueType } from "@/lib/contracts";
import type { DictKey } from "@/lib/i18n/en";
import { toMinutes } from "./format";

/** Form state: numbers kept as digit strings so fields can be empty while typing. */
export type FormValues = {
  eventType: EventType | "";
  customType: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  days: number;
  budget: string;
  guests: string;
  city: string;
  venueType: VenueType;
  preferences: string;
  wheelchairUsers: number;
  hearingSupport: boolean;
  visualSupport: boolean;
  quietRoom: boolean;
  a11yNotes: string;
};

export type FormField = keyof FormValues;
export type FormErrors = Partial<Record<FormField, DictKey>>;

export const EMPTY_FORM: FormValues = {
  eventType: "",
  customType: "",
  title: "",
  date: "",
  startTime: "10:00",
  endTime: "17:00",
  days: 1,
  budget: "",
  guests: "",
  city: "",
  venueType: "indoor",
  preferences: "",
  wheelchairUsers: 0,
  hearingSupport: false,
  visualSupport: false,
  quietRoom: false,
  a11yNotes: "",
};

const digits = (s: string) => s.replace(/\D/g, "");

/** Client-side validation (spec 01 §3.1): past date, end before start, guests 0, budget 0, caps. */
export function validateForm(v: FormValues, todayYmd: string): FormErrors {
  const e: FormErrors = {};
  if (!v.eventType) e.eventType = "err.required";
  if (!v.date) e.date = "err.required";
  else if (v.date < todayYmd) e.date = "err.datePast";
  if (!v.startTime) e.startTime = "err.required";
  if (!v.endTime) e.endTime = "err.required";
  else if (v.startTime && v.days === 1 && toMinutes(v.endTime) <= toMinutes(v.startTime)) e.endTime = "err.endBeforeStart";

  const guests = Number(digits(v.guests));
  if (!digits(v.guests)) e.guests = "err.required";
  else if (guests < 1) e.guests = "err.guests";
  else if (guests > LIMITS.guestsMax) e.guests = "err.guestsMax";

  const budget = Number(digits(v.budget));
  if (!digits(v.budget)) e.budget = "err.required";
  else if (budget <= 0) e.budget = "err.budget";
  else if (budget > LIMITS.budgetMax) e.budget = "err.budgetMax";

  if (v.preferences.length > LIMITS.preferencesMax) e.preferences = "err.tooLong";
  if (v.a11yNotes.length > LIMITS.preferencesMax) e.a11yNotes = "err.tooLong";
  return e;
}

export function toEventInput(v: FormValues, language: Language): EventInputDraft {
  return {
    eventType: v.eventType as EventType,
    ...(v.eventType === "custom" && v.customType.trim() ? { customType: v.customType.trim() } : {}),
    ...(v.title.trim() ? { title: v.title.trim() } : {}),
    date: v.date,
    startTime: v.startTime,
    endTime: v.endTime,
    days: v.days,
    budget: Number(digits(v.budget)),
    guests: Number(digits(v.guests)),
    ...(v.city.trim() ? { city: v.city.trim() } : {}),
    venueType: v.venueType,
    ...(v.preferences.trim() ? { preferences: v.preferences.trim() } : {}),
    accessibility: {
      wheelchairUsers: v.wheelchairUsers,
      hearingSupport: v.hearingSupport,
      visualSupport: v.visualSupport,
      quietRoom: v.quietRoom,
      ...(v.a11yNotes.trim() ? { notes: v.a11yNotes.trim() } : {}),
    },
    language,
  };
}

export function fromEventInput(i: EventInput | EventInputDraft): FormValues {
  const a = i.accessibility;
  return {
    eventType: i.eventType,
    customType: i.customType ?? "",
    title: i.title ?? "",
    date: i.date,
    startTime: i.startTime,
    endTime: i.endTime,
    days: i.days ?? 1,
    budget: String(i.budget),
    guests: String(i.guests),
    city: i.city ?? "",
    venueType: i.venueType,
    preferences: i.preferences ?? "",
    wheelchairUsers: a?.wheelchairUsers ?? 0,
    hearingSupport: a?.hearingSupport ?? false,
    visualSupport: a?.visualSupport ?? false,
    quietRoom: a?.quietRoom ?? false,
    a11yNotes: a?.notes ?? "",
  };
}
