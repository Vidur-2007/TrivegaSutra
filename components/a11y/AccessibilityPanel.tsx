"use client";

import { useState } from "react";
import { PersonStanding, Square, Volume2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useLang, useT } from "@/lib/i18n";
import { useA11yStore, type MotionPref, type TextSize } from "@/lib/a11y/store";
import { currentSectionText, speak, speechSupported, stopSpeaking } from "@/lib/a11y/speech";

function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div role="radiogroup" aria-label={label} className="grid grid-flow-col gap-1 rounded-xl bg-muted p-1">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`tap rounded-lg px-2 text-sm font-medium transition-colors ${
              value === o.value ? "bg-background text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ToggleRow({ id, label, desc, checked, onChange }: { id: string; label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-semibold">
          {label}
        </label>
        <p id={`${id}-desc`} className="text-sm text-muted-foreground">
          {desc}
        </p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={`${id}-desc`} className="mt-1 scale-125" />
    </div>
  );
}

export function AccessibilityPanel() {
  const t = useT();
  const [lang] = useLang();
  const s = useA11yStore();
  const [reading, setReading] = useState(false);
  const [unsupported, setUnsupported] = useState(false);

  const toggleRead = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    if (!speechSupported()) {
      setUnsupported(true);
      return;
    }
    if (speak(currentSectionText(), lang, () => setReading(false))) setReading(true);
  };

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={t("a11y.open")}
          title={t("a11y.open")}
          className="tap inline-flex items-center justify-center rounded-full border border-white/15 text-ivory hover:bg-white/10"
        >
          <PersonStanding aria-hidden className="size-5" />
        </button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-serif text-3xl font-normal">{t("a11y.title")}</SheetTitle>
          <SheetDescription>{t("a11y.desc")}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-6 px-4 pb-8">
          <Segmented<TextSize>
            label={t("a11y.textSize")}
            value={s.textSize}
            onChange={(v) => s.set("textSize", v)}
            options={[
              { value: 100, label: "100%" },
              { value: 115, label: "115%" },
              { value: 130, label: "130%" },
            ]}
          />
          <ToggleRow id="a11y-contrast" label={t("a11y.contrast")} desc={t("a11y.contrast.desc")} checked={s.highContrast} onChange={(v) => s.set("highContrast", v)} />
          <Segmented<MotionPref>
            label={t("a11y.motion")}
            value={s.motion}
            onChange={(v) => s.set("motion", v)}
            options={[
              { value: "system", label: t("a11y.motion.system") },
              { value: "reduce", label: t("a11y.motion.reduce") },
              { value: "full", label: t("a11y.motion.full") },
            ]}
          />
          <ToggleRow id="a11y-font" label={t("a11y.font")} desc={t("a11y.font.desc")} checked={s.easyFont} onChange={(v) => s.set("easyFont", v)} />
          <ToggleRow id="a11y-simple" label={t("a11y.simple")} desc={t("a11y.simple.desc")} checked={s.simpleView} onChange={(v) => s.set("simpleView", v)} />
          <div>
            <p className="mb-2 text-sm font-semibold">{t("a11y.read")}</p>
            <button type="button" onClick={toggleRead} aria-pressed={reading} className="pill w-full bg-primary text-primary-foreground">
              {reading ? <Square aria-hidden className="size-4" /> : <Volume2 aria-hidden className="size-4" />}
              {reading ? t("a11y.read.stop") : t("a11y.read.start")}
            </button>
            {unsupported && (
              <p role="status" className="mt-2 text-sm text-muted-foreground">
                {t("a11y.read.unsupported")}
              </p>
            )}
          </div>
          <button type="button" onClick={s.reset} className="tap self-start rounded-full px-3 text-sm font-semibold underline underline-offset-4">
            {t("a11y.reset")}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
