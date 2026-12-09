"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useT } from "@/lib/i18n";
import { TourButton } from "@/components/tour/Tour";
import { StoryScrub } from "./story/StoryScrub";
import { StoryStatic } from "./story/StoryStatic";

const INSIDE = [
  ["/plan", "nav.plan", "home.inside.plan"],
  ["/simulator", "nav.simulator", "plan.explore.whatif"],
  ["/insights", "nav.insights", "plan.explore.insights"],
  ["/live", "nav.live", "plan.explore.live"],
  ["/suite", "nav.suite", "plan.explore.suite"],
  ["/lab", "nav.lab", "plan.explore.lab"],
] as const;

/** Final landing section with the faint TRIVEGA watermark; "Skip intro" lands here. */
function Outro() {
  const t = useT();
  return (
    <section id="story-end" tabIndex={-1} aria-labelledby="story-end-title" className="dark relative isolate overflow-hidden bg-navy outline-none">
      <p aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[-0.18em] -z-10 text-center font-serif text-[22vw] leading-none text-ivory opacity-5 select-none">
        TRIVEGA
      </p>
      <div className="mx-auto max-w-4xl px-4 pt-20 pb-36 text-center sm:pt-28 sm:pb-[min(22vw,18rem)]">
        <h2 id="story-end-title" className="font-serif text-4xl leading-[1.05] text-ivory sm:text-6xl">
          {t("story.outro.lead")} <em className="text-workhorse">{t("story.outro.accent")}</em>
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-ivory/85">{t("story.outro.body")}</p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/plan" className="pill bg-workhorse text-ink shadow-[0_10px_30px_-10px_rgba(242,163,58,0.7)]">
            {t("home.cta.plan")} <ArrowRight aria-hidden className="size-4" />
          </Link>
          <Link href="/how-it-works" className="pill border border-white/20 text-ivory hover:bg-white/8">
            {t("home.cta.how")}
          </Link>
          <TourButton />
        </div>
        <dl className="mx-auto mt-14 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["24", t("home.fact.checks")],
            ["3", t("home.fact.rounds")],
            ["3", t("home.fact.languages")],
            ["32", t("home.fact.models")],
          ].map(([n, label]) => (
            <div key={label} className="glass rounded-[var(--radius-card)] p-4 text-left">
              <dt className="sr-only">{label}</dt>
              <dd className="font-mono text-3xl text-ivory">{n}</dd>
              <dd className="mt-1 text-sm text-mist">{label}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-16 micro text-mist">{t("home.inside.title")}</h3>
        <ul className="mt-5 grid grid-cols-1 gap-3 text-left sm:grid-cols-2 lg:grid-cols-3">
          {INSIDE.map(([href, label, desc]) => (
            <li key={href}>
              <Link href={href} className="glass group flex h-full min-h-11 flex-col rounded-[var(--radius-card)] p-4 transition-colors hover:bg-white/8 focus-visible:outline-2 focus-visible:outline-workhorse">
                <span className="inline-flex items-center gap-1.5 font-medium text-ivory">
                  {t(label)} <ArrowRight aria-hidden className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-1 text-sm text-mist">{t(desc)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Landing story (spec 01 §2). Both variants are in the HTML and CSS picks one from the
 * `<html>` attributes the boot script sets before paint (data-motion, data-view) and
 * prefers-reduced-motion, so there is no layout shift and no flash of the wrong one.
 */
export function Story() {
  return (
    <>
      <div className="story-scrub">
        <StoryScrub />
      </div>
      <div className="story-static">
        <StoryStatic />
      </div>
      <Outro />
    </>
  );
}
