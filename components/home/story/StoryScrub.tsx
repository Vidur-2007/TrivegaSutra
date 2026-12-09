"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { AlertTriangle, ArrowDown, ArrowRight, ChevronsDown } from "lucide-react";
import { useT } from "@/lib/i18n";
import { TourButton } from "@/components/tour/Tour";
import type { DictKey } from "@/lib/i18n/en";
import { formatINR, formatNumber } from "@/lib/client/format";
import { useReducedMotion } from "@/components/site/Providers";
import { AGENT_ICON } from "@/components/plan/room/AgentAvatars";
import { RANGES, chapterAt, fadeFrames } from "./chapters";
import { Phone } from "./Phone";
import { AgentOrbit } from "../AgentOrbit";

const ParticleCanvas = dynamic(() => import("./ParticleCanvas"), { ssr: false });

const CHIPS: { key: DictKey; x: string; y: string }[] = [
  { key: "story.chip.stage", x: "8%", y: "12%" },
  { key: "story.chip.catering", x: "58%", y: "4%" },
  { key: "story.chip.permissions", x: "30%", y: "44%" },
  { key: "story.chip.sound", x: "70%", y: "62%" },
  { key: "story.chip.volunteers", x: "4%", y: "80%" },
];

/** The visual area: right half on wide screens, lower half on phones (mirrors the canvas). */
const BOX = "absolute left-[6%] top-[54%] h-[36%] w-[74%] min-[900px]:left-[52%] min-[900px]:top-[18%] min-[900px]:h-[66%] min-[900px]:w-[40%]";
/** The text column: top on phones, left on wide screens. */
const TEXT = "absolute inset-x-0 top-0 px-5 pr-16 pt-[8.25rem] sm:pt-24 min-[900px]:top-1/2 min-[900px]:max-w-[46%] min-[900px]:-translate-y-1/2 min-[900px]:pl-[6vw] min-[900px]:pt-0";

/** A chapter layer: fades with its range; hidden (and out of the tab order) when not showing. */
function Layer({ k, p, children, interactive = false }: { k: number; p: MotionValue<number>; children: ReactNode; interactive?: boolean }) {
  const { at, op } = fadeFrames(k);
  const opacity = useTransform(p, at, op);
  const y = useTransform(opacity, [0, 1], [24, 0]);
  const visibility = useTransform(opacity, (v) => (v < 0.02 ? "hidden" : "visible"));
  const pointerEvents = useTransform(opacity, (v) => (v > 0.5 ? "auto" : "none"));
  return (
    <motion.div aria-hidden={interactive ? undefined : true} style={{ opacity, y, visibility, pointerEvents }} className="absolute inset-0">
      {children}
    </motion.div>
  );
}

function Headline({ lead, accent, as = "p" }: { lead: string; accent: string; as?: "p" | "h1" }) {
  const Tag = as;
  return (
    <Tag className="font-serif text-4xl leading-[1.04] text-ivory sm:text-5xl lg:text-6xl" {...(as === "h1" ? { id: "story-title" } : {})}>
      {lead} <em className="text-workhorse">{accent}</em>
    </Tag>
  );
}

function Counter({ p, to, format, label, row }: { p: MotionValue<number>; to: number; format: (n: number) => string; label: string; row: number }) {
  const [s, e] = RANGES[2];
  const v = useTransform(p, [s + 0.01, s + (e - s) * 0.55], [0, to], { clamp: true });
  const text = useTransform(v, (n) => format(Math.round(n)));
  return (
    <div className="absolute left-0" style={{ top: `calc(${((row + 0.5) / 3) * 100}% - 44px)` }}>
      <motion.span className="font-serif text-4xl text-ivory tabular-nums sm:text-5xl">{text}</motion.span>
      <span className="micro ml-3 text-mist">{label}</span>
    </div>
  );
}

export function StoryScrub() {
  const t = useT();
  const reduced = useReducedMotion();
  const track = useRef<HTMLElement>(null);
  const { scrollYProgress: p } = useScroll({ target: track, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(p, "change", (v) => {
    const k = chapterAt(v).k;
    setActive((prev) => (prev === k ? prev : k));
  });
  const bar = useTransform(p, [0, 1], [0, 1]);
  const pct = useTransform(p, (v) => `${String(Math.round(v * 100)).padStart(2, "0")}%`);
  const hint = useTransform(p, [0, 0.03], [1, 0]);
  const chipY = useTransform(p, [RANGES[1][0], RANGES[1][1]], [30, -30]);

  const jump = (k: number) => {
    const el = track.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const total = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: top + (RANGES[k][0] + 0.04) * total, behavior: reduced ? "auto" : "smooth" });
  };
  const skip = () => {
    const end = document.getElementById("story-end");
    end?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    end?.focus({ preventScroll: true });
  };

  const agents = (["mastermind", "workhorse", "devils_advocate"] as const).map((a, i) => ({ a, Icon: AGENT_ICON[a], pos: [["50%", "20%"], ["20%", "78%"], ["80%", "78%"]][i] }));

  return (
    <section ref={track} aria-labelledby="story-title" className="dark relative h-[500vh] bg-navy">
      <div className="noise sticky top-0 h-svh overflow-hidden">
        <div aria-hidden className="fx pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_72%_45%,rgba(110,123,255,0.14),transparent_70%),radial-gradient(40%_40%_at_15%_85%,rgba(242,163,58,0.08),transparent_70%)]" />
        {!reduced && <ParticleCanvas progress={p} />}

        {/* 0 · hero */}
        <Layer k={0} p={p} interactive>
          <div className={TEXT}>
            <p className="micro text-mist">{t("home.eyebrow")}</p>
            <div className="mt-4">
              <Headline as="h1" lead={t("app.tagline.lead")} accent={t("app.tagline.accent")} />
            </div>
            <p className="mt-4 font-mono text-sm tracking-[0.12em] text-mist uppercase">{t("app.subline")}</p>
            <p className="mt-5 hidden max-w-lg text-base text-ivory/85 sm:block sm:text-lg">{t("home.lede")}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/plan" className="pill bg-workhorse text-ink shadow-[0_10px_30px_-10px_rgba(242,163,58,0.7)]">
                {t("home.cta.plan")} <ArrowRight aria-hidden className="size-4" />
              </Link>
              <Link href="/how-it-works" className="pill border border-white/20 text-ivory hover:bg-white/8">
                {t("home.cta.how")}
              </Link>
              <TourButton />
            </div>
          </div>
          <div className={`${BOX} hidden items-center justify-center min-[900px]:flex`}>
            <div className="w-full max-w-[26rem]">
              <AgentOrbit label={t("home.illustration")} names={[t("agent.mastermind"), t("agent.workhorse"), t("agent.devils_advocate")]} />
            </div>
          </div>
        </Layer>

        {/* 1 · a hundred small decisions */}
        <Layer k={1} p={p}>
          <div className={TEXT}>
            <Headline lead={t("story.ch1.lead")} accent={t("story.ch1.accent")} />
            <p className="mt-4 max-w-md text-base text-ivory/85 sm:text-lg">{t("story.ch1.body")}</p>
          </div>
          <motion.div className={BOX} style={{ y: chipY }}>
            {CHIPS.map((c) => (
              <span key={c.key} className="glass absolute rounded-full px-3 py-1.5 text-sm text-ivory" style={{ left: c.x, top: c.y }}>
                {t(c.key)}
              </span>
            ))}
          </motion.div>
        </Layer>

        {/* 2 · the numbers */}
        <Layer k={2} p={p}>
          <div className={TEXT}>
            <Headline lead={t("story.ch2.lead")} accent={t("story.ch2.accent")} />
            <p className="mt-4 max-w-md text-base text-ivory/85 sm:text-lg">{t("story.ch2.body")}</p>
          </div>
          <div className={BOX}>
            <Counter p={p} to={200000} format={formatINR} label={t("story.counter.budget")} row={0} />
            <Counter p={p} to={500} format={(n) => formatNumber(n)} label={t("story.counter.guests")} row={1} />
            <Counter p={p} to={1} format={(n) => String(n)} label={t("story.counter.days")} row={2} />
          </div>
        </Layer>

        {/* 3 · one AI misses its own mistakes */}
        <Layer k={3} p={p}>
          <div className={TEXT}>
            <Headline lead={t("story.ch3.lead")} accent={t("story.ch3.accent")} />
            <p className="mt-4 max-w-md text-base text-ivory/85 sm:text-lg">{t("story.ch3.body")}</p>
          </div>
          <div className={BOX}>
            <span className="absolute inline-flex items-center gap-1 rounded-full bg-devil/20 px-2 py-1 text-xs font-semibold text-devil-light" style={{ left: "56%", top: "calc(40% - 52px)" }}>
              <AlertTriangle aria-hidden className="size-3.5" /> {t("story.ch3.overlap")}
            </span>
            <span className="absolute inline-flex items-center gap-1 rounded-full bg-devil/20 px-2 py-1 text-xs font-semibold text-devil-light" style={{ right: "0", top: "calc(40% + max(40px, 22%) + 14px)" }}>
              <AlertTriangle aria-hidden className="size-3.5" /> {t("story.ch3.over")}
            </span>
          </div>
        </Layer>

        {/* 4 · three minds */}
        <Layer k={4} p={p}>
          <div className={TEXT}>
            <Headline lead={t("story.ch4.lead")} accent={t("story.ch4.accent")} />
            <p className="mt-4 max-w-md text-sm text-ivory/85 sm:text-lg">{t("story.ch4.body")}</p>
          </div>
          <div className={BOX}>
            {agents.map(({ a, Icon, pos }) => (
              <span key={a} className="glass absolute inline-flex -translate-x-1/2 translate-y-[3.2rem] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap text-ivory" style={{ left: pos[0], top: pos[1] }}>
                <Icon aria-hidden className="size-3.5" /> {t(`agent.${a}`)}
              </span>
            ))}
          </div>
        </Layer>

        {/* 5 · one vision, the phone */}
        <Layer k={5} p={p} interactive>
          <div className={TEXT}>
            <div aria-hidden>
              <Headline lead={t("story.ch5.lead")} accent={t("story.ch5.accent")} />
              <p className="mt-4 hidden max-w-md text-base text-ivory/85 sm:block sm:text-lg">{t("story.ch5.body")}</p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/plan" className="pill bg-workhorse text-ink">
                {t("home.cta.plan")} <ArrowRight aria-hidden className="size-4" />
              </Link>
              <Link href="/how-it-works" className="pill border border-white/20 text-ivory hover:bg-white/8">
                {t("home.cta.how")}
              </Link>
            </div>
          </div>
          <div aria-hidden className="absolute bottom-10 left-1/2 origin-bottom -translate-x-1/2 scale-[0.72] min-[900px]:top-1/2 min-[900px]:bottom-auto min-[900px]:left-[72%] min-[900px]:origin-center min-[900px]:-translate-y-1/2 min-[900px]:scale-100">
            <Phone
              renderNotif={(i, node) => {
                const [s, e] = RANGES[5];
                return <Notif p={p} at={s + (e - s) * (0.12 + i * 0.16)}>{node}</Notif>;
              }}
            />
          </div>
        </Layer>

        {/* chapter index */}
        <nav aria-label={t("story.chapters")} className="absolute top-1/2 right-2 z-10 -translate-y-1/2 sm:right-4">
          <ol className="flex flex-col items-end">
            {[1, 2, 3, 4, 5].map((k) => {
              const on = active === k;
              const label = t(`story.label.${k}` as DictKey);
              return (
                <li key={k}>
                  <button type="button" onClick={() => jump(k)} aria-current={on ? "step" : undefined} aria-label={t("story.goto", { n: k, label })} className="tap group flex items-center justify-end gap-2 px-1 text-right">
                    <span className={`hidden text-xs transition-opacity sm:inline ${on ? "text-ivory opacity-100" : "opacity-0 group-hover:opacity-70 group-focus-visible:opacity-70"}`}>{label}</span>
                    <span className={`font-mono text-xs ${on ? "text-workhorse" : "text-mist"}`}>{String(k).padStart(2, "0")}</span>
                    <span aria-hidden className={`h-px transition-all ${on ? "w-6 bg-workhorse" : "w-3 bg-mist/60"}`} />
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* skip, hint, progress */}
        <button type="button" onClick={skip} className="tap absolute right-3 bottom-5 z-10 inline-flex items-center gap-1 rounded-full px-3 text-sm text-mist hover:text-ivory sm:top-20 sm:right-5 sm:bottom-auto">
          {t("story.skip")} <ArrowDown aria-hidden className="size-4" />
        </button>
        <motion.p aria-hidden style={{ opacity: hint }} className="micro absolute bottom-8 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 text-mist">
          <ChevronsDown className="size-4 animate-bounce" /> {t("story.scrollHint")}
        </motion.p>
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-white/10">
          <motion.div style={{ scaleX: bar }} className="h-full origin-left bg-workhorse" />
        </div>
        <motion.span aria-hidden className="absolute bottom-2 left-3 font-mono text-[11px] text-mist">
          {pct}
        </motion.span>
      </div>

      {/* The whole story as text, in order, for screen readers (the visual layers above are aria-hidden). */}
      <div className="sr-only">
        {[1, 2, 3, 4, 5].map((k) => (
          <div key={k}>
            <h2>
              {t(`story.ch${k}.lead` as DictKey)} {t(`story.ch${k}.accent` as DictKey)}
            </h2>
            <p>{t(`story.ch${k}.body` as DictKey)}</p>
            {k === 5 && (
              <ul>
                <li>{t("story.notif.1")}</li>
                <li>{t("story.notif.2")}</li>
                <li>{t("story.notif.3")}</li>
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Notif({ p, at, children }: { p: MotionValue<number>; at: number; children: ReactNode }) {
  const opacity = useTransform(p, [at, at + 0.03], [0, 1]);
  const y = useTransform(p, [at, at + 0.03], [-16, 0]);
  return <motion.div style={{ opacity, y }}>{children}</motion.div>;
}
