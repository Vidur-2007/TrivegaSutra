"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { useT } from "@/lib/i18n";
import { TourButton } from "@/components/tour/Tour";
import { AgentOrbit } from "./AgentOrbit";

const reveal = (delay: number) => ({
  initial: { opacity: 0, y: 24, filter: "blur(12px)" },
  animate: { opacity: 1, y: 0, filter: "blur(0px)" },
  transition: { duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] as const },
});

export function Hero() {
  const t = useT();
  return (
    <section aria-labelledby="hero-title" className="dark relative isolate overflow-hidden bg-navy noise">
      <div aria-hidden className="fx pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_70%_40%,rgba(110,123,255,0.18),transparent_70%),radial-gradient(40%_40%_at_20%_80%,rgba(242,163,58,0.10),transparent_70%)]" />
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 py-16 sm:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:py-28">
        <div>
          <motion.p {...reveal(0)} className="micro text-mist">
            {t("home.eyebrow")}
          </motion.p>
          <motion.h1 {...reveal(0.08)} id="hero-title" className="mt-5 font-serif text-5xl leading-[1.02] text-ivory sm:text-6xl lg:text-7xl">
            {t("app.tagline.lead")} <em className="text-workhorse">{t("app.tagline.accent")}</em>
          </motion.h1>
          <motion.p {...reveal(0.16)} className="mt-5 font-mono text-sm tracking-[0.12em] text-mist uppercase">
            {t("app.subline")}
          </motion.p>
          <motion.p {...reveal(0.22)} className="mt-6 max-w-xl text-lg text-ivory/90">
            {t("home.lede")}
          </motion.p>
          <motion.div {...reveal(0.3)} className="mt-9 flex flex-wrap gap-3">
            <Link href="/plan" className="pill bg-workhorse text-ink shadow-[0_10px_30px_-10px_rgba(242,163,58,0.7)]">
              {t("home.cta.plan")} <ArrowRight aria-hidden className="size-4" />
            </Link>
            <Link href="/how-it-works" className="pill border border-white/20 text-ivory hover:bg-white/8">
              {t("home.cta.how")}
            </Link>
            <TourButton />
          </motion.div>
          <motion.dl {...reveal(0.38)} className="mt-12 grid max-w-lg grid-cols-3 gap-4">
            {[
              ["24", t("home.fact.checks")],
              ["3", t("home.fact.rounds")],
              ["3", t("home.fact.languages")],
            ].map(([n, label]) => (
              <div key={label} className="glass rounded-[var(--radius-card)] p-4">
                <dt className="sr-only">{label}</dt>
                <dd className="font-mono text-3xl text-ivory">{n}</dd>
                <dd className="mt-1 text-sm text-mist">{label}</dd>
              </div>
            ))}
          </motion.dl>
        </div>
        <motion.div {...reveal(0.2)} className="mx-auto w-full max-w-md">
          <AgentOrbit label={t("home.illustration")} names={[t("agent.mastermind"), t("agent.workhorse"), t("agent.devils_advocate")]} />
        </motion.div>
      </div>
    </section>
  );
}
