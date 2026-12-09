"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Briefcase,
  Cake,
  ChevronDown,
  GraduationCap,
  Heart,
  Loader2,
  MessageSquareText,
  Mic,
  Minus,
  Plus,
  Presentation,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { makeSampleInputs, type EventInputDraft, type EventType, type ParseResult, type VenueType } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import type { DictKey } from "@/lib/i18n/en";
import { EMPTY_FORM, FIELD_LABEL, fromEventInput, mergeParsed, toEventInput, validateForm, type FormErrors, type FormField, type FormValues } from "@/lib/client/eventForm";
import { DescribeIt } from "./DescribeIt";
import { onTourAction } from "@/lib/client/tour";
import { formatINR, groupDigits, todayYmd } from "@/lib/client/format";

const TYPES: { value: EventType; icon: LucideIcon }[] = [
  { value: "college_fest", icon: GraduationCap },
  { value: "workshop", icon: Presentation },
  { value: "birthday", icon: Cake },
  { value: "conference", icon: Mic },
  { value: "wedding", icon: Heart },
  { value: "corporate", icon: Briefcase },
  { value: "custom", icon: Sparkles },
];
const VENUES: VenueType[] = ["indoor", "outdoor", "mixed"];
const SAMPLES = ["college_fest", "workshop", "birthday"] as const;

const inputCls =
  "tap w-full rounded-xl border border-white/15 bg-white/5 px-3 text-ivory placeholder:text-mist/70 aria-[invalid=true]:border-devil-light data-[filled=true]:border-approved data-[filled=true]:ring-2 data-[filled=true]:ring-approved/50 [color-scheme:dark]";

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-ivory">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-mist">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-devil-light">
          <span aria-hidden>⚠ </span>
          {error}
        </p>
      )}
    </div>
  );
}

function Stepper({ id, label, value, onChange, min = 0, max = 999 }: { id: string; label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="text-sm font-semibold text-ivory">
        {label}
      </label>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label={t("form.decrease", { field: label })} className="tap grid place-items-center rounded-full border border-white/15 hover:bg-white/10">
          <Minus aria-hidden className="size-4" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value.replace(/\D/g, "")) || 0)))}
          className="tap w-16 rounded-xl border border-white/15 bg-white/5 text-center font-mono text-ivory"
        />
        <button type="button" onClick={() => onChange(Math.min(max, value + 1))} aria-label={t("form.increase", { field: label })} className="tap grid place-items-center rounded-full border border-white/15 hover:bg-white/10">
          <Plus aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

function Toggle({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={id} className="tap flex cursor-pointer items-center gap-3 rounded-xl px-1">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[#2FB67C]" />
      <span className="text-sm text-ivory">{label}</span>
    </label>
  );
}

export function EventForm({ running, onSubmit }: { running: boolean; onSubmit: (input: EventInputDraft) => void }) {
  const t = useT();
  const [lang] = useLang();
  const uid = useId();
  const id = (f: string) => `${uid}-${f}`;
  const formRef = useRef<HTMLFormElement>(null);
  const [v, setV] = useState<FormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [more, setMore] = useState(false);
  const [describe, setDescribe] = useState(true);
  const [filled, setFilled] = useState<Set<FormField>>(new Set());
  const [missing, setMissing] = useState<string[] | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const set = <K extends FormField>(k: K, value: FormValues[K]) => {
    const next = { ...v, [k]: value };
    setV(next);
    if (filled.has(k)) setFilled((prev) => new Set([...prev].filter((x) => x !== k)));
    if (submitted) setErrors(validateForm(next, todayYmd()));
  };
  const err = (f: FormField) => (errors[f] ? t(errors[f] as DictKey) : undefined);
  const fill = (f: FormField) => ({ "data-filled": filled.has(f) || undefined });
  const aria = (f: FormField, hint = false) => ({
    ...fill(f),
    "aria-invalid": errors[f] ? true : undefined,
    "aria-describedby": errors[f] ? id(`${f}-error`) : hint ? id(`${f}-hint`) : undefined,
  });

  const applySample = (k: (typeof SAMPLES)[number]) => {
    const sample = makeSampleInputs()[k];
    setV(fromEventInput(sample));
    setErrors({});
    setMore(Boolean(sample.city || sample.preferences));
    setFilled(new Set());
    setMissing(null);
  };

  // The guided tour fills the college-fest sample.
  useEffect(
    () =>
      onTourAction((a) => {
        if (a !== "sample") return;
        const sample = makeSampleInputs().college_fest;
        setV(fromEventInput(sample));
        setErrors({});
        setMore(Boolean(sample.city || sample.preferences));
        setFilled(new Set());
        setMissing(null);
      }),
    [],
  );

  const onParsed = (r: ParseResult) => {
    const { values, filled: got } = mergeParsed(v, r.input);
    setV(values);
    setFilled(new Set(got));
    setMissing(r.missing);
    setErrors({});
    if (got.includes("city") || got.includes("preferences")) setMore(true);
    // Move focus to the result so keyboard and screen-reader users hear what happened.
    requestAnimationFrame(() => resultRef.current?.focus());
  };
  const missingLabel = (m: string) => {
    const key = FIELD_LABEL[m as FormField];
    return key ? t(key) : m;
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const found = validateForm(v, todayYmd());
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    onSubmit(toEventInput(v, lang));
  };

  const budget = Number(v.budget.replace(/\D/g, ""));
  const guests = Number(v.guests.replace(/\D/g, ""));
  const errorCount = Object.keys(errors).length;

  return (
    <form ref={formRef} onSubmit={submit} noValidate aria-labelledby={id("title")} className="glass flex flex-col gap-6 rounded-[var(--radius-sheet)] p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id={id("title")} className="font-serif text-3xl text-ivory">
          {t("form.title")}
        </h2>
        <button type="button" aria-expanded={describe} aria-controls={id("describe")} onClick={() => setDescribe((d) => !d)} className="tap inline-flex items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-ivory hover:bg-white/10">
          <MessageSquareText aria-hidden className="size-4" />
          {describe ? t("describe.close") : t("describe.toggle")}
        </button>
      </div>

      <div id={id("describe")} hidden={!describe}>
        {describe && <DescribeIt onParsed={onParsed} />}
      </div>

      {missing && (
        <div ref={resultRef} tabIndex={-1} role="status" className="rounded-2xl border border-approved/50 bg-approved/10 p-4 text-sm text-ivory outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus)]">
          <p className="font-semibold">{t("describe.filled", { n: filled.size })}</p>
          {missing.length > 0 && (
            <p className="mt-1">
              {t("describe.missing")} <span className="font-semibold">{missing.map(missingLabel).join(", ")}</span>
            </p>
          )}
        </div>
      )}

      <div>
        <p className="micro mb-2 text-mist">{t("form.samples")}</p>
        <div className="flex flex-wrap gap-2">
          {SAMPLES.map((s) => (
            <button key={s} type="button" onClick={() => applySample(s)} className="tap rounded-full border border-white/15 bg-white/5 px-4 text-sm text-ivory transition-colors hover:border-workhorse/60 hover:bg-white/10">
              {t(`sample.${s}`)}
            </button>
          ))}
        </div>
      </div>

      <fieldset aria-describedby={errors.eventType ? id("eventType-error") : undefined} {...fill("eventType")} className="rounded-2xl data-[filled=true]:ring-2 data-[filled=true]:ring-approved/50 data-[filled=true]:ring-offset-4 data-[filled=true]:ring-offset-transparent">
        <legend className="mb-2 text-sm font-semibold text-ivory">{t("form.eventType")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TYPES.map(({ value, icon: Icon }) => {
            const checked = v.eventType === value;
            return (
              <label
                key={value}
                className={`tap flex cursor-pointer flex-col items-start gap-2 rounded-2xl border p-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-[var(--focus)] ${
                  checked ? "border-workhorse bg-workhorse/12" : "border-white/12 bg-white/4 hover:bg-white/8"
                }`}
              >
                <input type="radio" name="eventType" value={value} checked={checked} onChange={() => set("eventType", value)} className="sr-only" />
                <Icon aria-hidden className={`size-5 ${checked ? "text-workhorse" : "text-mist"}`} />
                <span className="text-sm font-medium text-ivory">{t(`eventType.${value}`)}</span>
              </label>
            );
          })}
        </div>
        {errors.eventType && (
          <p id={id("eventType-error")} className="mt-2 text-sm font-medium text-devil-light">
            <span aria-hidden>⚠ </span>
            {err("eventType")}
          </p>
        )}
      </fieldset>

      {v.eventType === "custom" && (
        <Field id={id("customType")} label={t("form.customType")}>
          <input id={id("customType")} name="customType" {...fill("customType")} value={v.customType} maxLength={80} onChange={(e) => set("customType", e.target.value)} className={inputCls} />
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={id("date")} label={t("form.date")} error={err("date")}>
          <input id={id("date")} name="date" type="date" min={todayYmd()} value={v.date} onChange={(e) => set("date", e.target.value)} className={inputCls} {...aria("date")} />
        </Field>
        <Field id={id("days")} label={t("form.days")}>
          <select id={id("days")} name="days" {...fill("days")} value={v.days} onChange={(e) => set("days", Number(e.target.value))} className={inputCls}>
            {[1, 2, 3].map((d) => (
              <option key={d} value={d} className="bg-navy">
                {d}
              </option>
            ))}
          </select>
        </Field>
        <Field id={id("startTime")} label={t("form.startTime")} error={err("startTime")}>
          <input id={id("startTime")} name="startTime" type="time" value={v.startTime} onChange={(e) => set("startTime", e.target.value)} className={inputCls} {...aria("startTime")} />
        </Field>
        <Field id={id("endTime")} label={t("form.endTime")} error={err("endTime")}>
          <input id={id("endTime")} name="endTime" type="time" value={v.endTime} onChange={(e) => set("endTime", e.target.value)} className={inputCls} {...aria("endTime")} />
        </Field>
        <Field id={id("budget")} label={t("form.budget")} error={err("budget")} hint={budget > 0 && guests > 0 ? t("form.budget.perGuest", { amount: formatINR(budget / guests) }) : undefined}>
          <input
            id={id("budget")}
            name="budget"
            inputMode="numeric"
            autoComplete="off"
            value={groupDigits(v.budget)}
            onChange={(e) => set("budget", e.target.value.replace(/\D/g, ""))}
            className={`${inputCls} font-mono`}
            {...aria("budget", budget > 0 && guests > 0)}
          />
        </Field>
        <Field id={id("guests")} label={t("form.guests")} error={err("guests")}>
          <input id={id("guests")} name="guests" inputMode="numeric" autoComplete="off" value={v.guests} onChange={(e) => set("guests", e.target.value.replace(/\D/g, ""))} className={`${inputCls} font-mono`} {...aria("guests")} />
        </Field>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-ivory">{t("form.venueType")}</legend>
        <div role="radiogroup" aria-label={t("form.venueType")} {...fill("venueType")} className="data-[filled=true]:border-approved data-[filled=true]:ring-2 data-[filled=true]:ring-approved/50 grid grid-cols-3 gap-1 rounded-2xl border border-white/12 p-1">
          {VENUES.map((x) => (
            <button key={x} type="button" role="radio" aria-checked={v.venueType === x} onClick={() => set("venueType", x)} className={`tap rounded-xl text-sm font-medium transition-colors ${v.venueType === x ? "bg-ivory text-ink" : "text-ivory/85 hover:bg-white/8"}`}>
              {t(`venue.${x}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <button type="button" aria-expanded={more} aria-controls={id("more")} onClick={() => setMore((m) => !m)} className="tap inline-flex items-center gap-2 text-sm font-semibold text-ivory">
          <ChevronDown aria-hidden className={`size-4 transition-transform ${more ? "rotate-180" : ""}`} />
          {t("form.more")}
        </button>
        <div id={id("more")} hidden={!more} className="mt-3 grid gap-4">
          <Field id={id("city")} label={t("form.city")} hint={t("form.city.hint")}>
            <input id={id("city")} name="city" {...fill("city")} value={v.city} maxLength={80} autoComplete="address-level2" onChange={(e) => set("city", e.target.value)} className={inputCls} aria-describedby={id("city-hint")} />
          </Field>
          <Field id={id("preferences")} label={t("form.preferences")} error={err("preferences")} hint={t("form.preferences.hint")}>
            <textarea id={id("preferences")} name="preferences" rows={3} value={v.preferences} onChange={(e) => set("preferences", e.target.value)} className={`${inputCls} py-2`} {...aria("preferences", true)} />
          </Field>
        </div>
      </div>

      <fieldset className="rounded-2xl border border-white/12 p-4 data-[filled=true]:border-approved" data-filled={["wheelchairUsers", "hearingSupport", "visualSupport", "quietRoom", "a11yNotes"].some((x) => filled.has(x as FormField)) || undefined}>
        <legend className="px-1 text-sm font-semibold text-ivory">{t("form.a11y")}</legend>
        <p className="mb-3 text-xs text-mist">{t("form.a11y.desc")}</p>
        <div className="flex flex-col gap-1">
          <Stepper id={id("wheelchair")} label={t("form.a11y.wheelchair")} value={v.wheelchairUsers} onChange={(n) => set("wheelchairUsers", n)} max={20000} />
          <Toggle id={id("hearing")} label={t("form.a11y.hearing")} checked={v.hearingSupport} onChange={(b) => set("hearingSupport", b)} />
          <Toggle id={id("visual")} label={t("form.a11y.visual")} checked={v.visualSupport} onChange={(b) => set("visualSupport", b)} />
          <Toggle id={id("quiet")} label={t("form.a11y.quiet")} checked={v.quietRoom} onChange={(b) => set("quietRoom", b)} />
          <div className="mt-2">
            <Field id={id("a11yNotes")} label={t("form.a11y.notes")} error={err("a11yNotes")}>
              <input id={id("a11yNotes")} name="a11yNotes" value={v.a11yNotes} onChange={(e) => set("a11yNotes", e.target.value)} className={inputCls} {...aria("a11yNotes")} />
            </Field>
          </div>
        </div>
      </fieldset>

      {errorCount > 0 && (
        <p role="alert" className="rounded-xl border border-devil/60 bg-devil/10 px-4 py-3 text-sm font-medium text-ivory">
          {t("form.errorSummary", { n: errorCount })}
        </p>
      )}

      <button type="submit" disabled={running} className="pill w-full bg-workhorse text-base text-ink shadow-[0_12px_30px_-12px_rgba(242,163,58,0.8)]">
        {running ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
        {running ? t("form.running") : t("form.submit")}
      </button>
    </form>
  );
}
