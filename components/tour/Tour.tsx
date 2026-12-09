"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, Pause, Play, X } from "lucide-react";
import { TOUR_STEPS, useTour } from "@/lib/client/tour";
import { useT } from "@/lib/i18n";

const FOCUS_ATTR = "data-tour-focus";

/**
 * The 60-second tour card. Mounted once in the root layout, after the page, so the page's
 * listeners are subscribed before a step fires its action. It moves between pages with the
 * router, fires the step's action, outlines the step's target and advances on a timer.
 */
export function Tour() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const { active, index, paused, next, back, stop, togglePause, fire } = useTour();
  const step = TOUR_STEPS[index];
  // Elapsed time belongs to one step, so a new step never inherits the last step's time.
  const [clock, setClock] = useState({ index: -1, ms: 0 });
  const elapsed = clock.index === index ? clock.ms : 0;
  const firedFor = useRef(-1);

  // Go to the step's page.
  useEffect(() => {
    if (active && step && pathname !== step.path) router.push(step.path);
  }, [active, step, pathname, router]);

  // Once on the right page: fire the action, then outline and scroll to the target.
  useEffect(() => {
    if (!active || !step || pathname !== step.path) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (firedFor.current !== index) {
      firedFor.current = index;
      if (step.action) {
        const a = step.action;
        timers.push(setTimeout(() => fire(a), 400));
      }
    }
    let el: Element | null = null;
    timers.push(
      setTimeout(() => {
        el = step.target ? document.querySelector(step.target) : null;
        if (!el) return;
        el.setAttribute(FOCUS_ATTR, "");
        const reduce = document.documentElement.dataset.motion === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
      }, 900),
    );
    return () => {
      timers.forEach(clearTimeout);
      el?.removeAttribute(FOCUS_ATTR);
    };
  }, [active, step, index, pathname, fire]);

  // Timer: restart for each step; runs only once the step's page is showing, and holds while paused.
  const onPage = !!step && pathname === step.path;
  useEffect(() => {
    if (!active || paused || !onPage) return;
    const tick = setInterval(() => setClock((c) => ({ index, ms: (c.index === index ? c.ms : 0) + 100 })), 100);
    return () => clearInterval(tick);
  }, [active, paused, onPage, index]);
  useEffect(() => {
    if (active && step && elapsed >= step.ms) next();
  }, [active, step, elapsed, next]);

  // Escape ends the tour.
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stop();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, stop]);

  // Firing for the same index again is allowed after the tour restarts.
  useEffect(() => {
    if (!active) firedFor.current = -1;
  }, [active]);

  if (!active || !step) return null;
  const last = index === TOUR_STEPS.length - 1;
  const share = Math.min(1, elapsed / step.ms);

  return (
    <div
      role="region"
      aria-label={t("tour.label")}
      className="dark fixed inset-x-2 bottom-20 z-[70] mx-auto max-w-md rounded-3xl border border-white/12 bg-navy-2/95 p-4 text-ivory shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur sm:bottom-6"
    >
      <div className="flex gap-1" aria-hidden>
        {TOUR_STEPS.map((s, i) => (
          <span key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/12">
            <span className="block h-full rounded-full bg-workhorse" style={{ width: `${i < index ? 100 : i === index ? share * 100 : 0}%` }} />
          </span>
        ))}
      </div>
      <div aria-live="polite" className="mt-3">
        <p className="micro text-mist">{t("tour.step", { n: index + 1, total: TOUR_STEPS.length })}</p>
        <p className="mt-1 font-serif text-xl text-ivory">{t(`tour.${step.id}.title`)}</p>
        <p className="mt-1 text-sm text-ivory/80">{t(`tour.${step.id}.body`)}</p>
      </div>
      <div className="mt-3 flex items-center gap-1">
        <button type="button" onClick={back} disabled={index === 0} aria-label={t("tour.back")} className="tap inline-flex items-center justify-center rounded-full px-2 text-sm text-ivory/85 hover:bg-white/10 disabled:opacity-40">
          <ChevronLeft aria-hidden className="size-4" />
        </button>
        <button type="button" onClick={togglePause} aria-pressed={paused} className="tap inline-flex items-center gap-1.5 rounded-full px-3 text-sm text-ivory/85 hover:bg-white/10">
          {paused ? <Play aria-hidden className="size-4" /> : <Pause aria-hidden className="size-4" />}
          {paused ? t("tour.resume") : t("tour.pause")}
        </button>
        <button type="button" onClick={stop} className="tap inline-flex items-center gap-1.5 rounded-full px-3 text-sm text-ivory/85 hover:bg-white/10">
          <X aria-hidden className="size-4" /> {t("tour.skip")}
        </button>
        <button type="button" onClick={next} className="tap pill ml-auto bg-ivory px-5 text-sm font-semibold text-ink hover:bg-white">
          {last ? t("tour.done") : t("tour.next")}
        </button>
      </div>
    </div>
  );
}

/** "Take the 60-second tour" button for the landing page and elsewhere. */
export function TourButton({ className = "" }: { className?: string }) {
  const t = useT();
  const start = useTour((s) => s.start);
  return (
    <button type="button" onClick={start} className={`pill inline-flex items-center gap-2 border border-white/20 text-ivory hover:bg-white/8 ${className}`}>
      <Play aria-hidden className="size-4" /> {t("tour.start")}
    </button>
  );
}
