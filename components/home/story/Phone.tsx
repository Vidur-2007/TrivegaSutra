"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { CalendarCheck, CloudRain, ShieldCheck } from "lucide-react";
import { useLang, useT } from "@/lib/i18n";
import type { Language } from "@/lib/contracts";

const LOCALE: Record<Language, string> = { en: "en-IN", hi: "hi-IN", te: "te-IN" };

// Lock-screen clock: client-only (empty on the server) so hydration never mismatches.
const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 30_000);
  return () => clearInterval(id);
};
const minuteKey = () => Math.floor(Date.now() / 60_000);

export const NOTIFS = [
  { icon: ShieldCheck, key: "story.notif.1", tint: "text-approved" },
  { icon: CalendarCheck, key: "story.notif.2", tint: "text-workhorse" },
  { icon: CloudRain, key: "story.notif.3", tint: "text-mastermind" },
] as const;

/** A phone lock screen. `renderNotif` lets the scroll story animate each notification. */
export function Phone({ renderNotif }: { renderNotif?: (i: number, node: ReactNode) => ReactNode }) {
  const t = useT();
  const [lang] = useLang();
  const minute = useSyncExternalStore(subscribe, minuteKey, () => 0);
  const now = minute ? new Date(minute * 60_000) : null;
  const time = now ? new Intl.DateTimeFormat(LOCALE[lang], { hour: "2-digit", minute: "2-digit", hour12: false }).format(now) : " ";
  const date = now ? new Intl.DateTimeFormat(LOCALE[lang], { weekday: "long", day: "numeric", month: "long" }).format(now) : " ";

  return (
    <figure aria-label={t("story.phone.label")} className="relative mx-auto aspect-[9/19] w-[min(64vw,250px)] rounded-[2.4rem] border border-white/15 bg-gradient-to-b from-[#1a2240] to-[#0b1020] p-3 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)] lg:w-[260px]">
      <div aria-hidden className="mx-auto mb-3 h-5 w-24 rounded-full bg-black/70" />
      <p className="text-center font-serif text-5xl leading-none text-ivory tabular-nums">{time}</p>
      <p className="mt-1 text-center text-xs text-mist">{date}</p>
      <ul className="mt-5 flex flex-col gap-2">
        {NOTIFS.map(({ icon: Icon, key, tint }, i) => {
          const node = (
            <div className="glass flex gap-2 rounded-2xl p-2.5 text-left">
              <Icon aria-hidden className={`mt-0.5 size-4 shrink-0 ${tint}`} />
              <div className="min-w-0">
                <p className="flex justify-between gap-2 font-mono text-[10px] tracking-wider text-mist uppercase">
                  <span>TRIVEGA SUTRA</span>
                  <span>{t("story.notif.now")}</span>
                </p>
                <p className="text-[12.5px] leading-snug text-ivory">{t(key)}</p>
              </div>
            </div>
          );
          return <li key={key}>{renderNotif ? renderNotif(i, node) : node}</li>;
        })}
      </ul>
    </figure>
  );
}
