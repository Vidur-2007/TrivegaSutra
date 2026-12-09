"use client";

import type { Language } from "@/lib/contracts";

const VOICE_LANG: Record<Language, string> = { en: "en-IN", hi: "hi-IN", te: "te-IN" };

export const speechSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

/** Reads text aloud in the chosen language. Returns false when unsupported. */
export function speak(text: string, lang: Language, onEnd?: () => void): boolean {
  if (!speechSupported() || !text.trim()) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\s+/g, " ").trim());
  u.lang = VOICE_LANG[lang];
  const voice = window.speechSynthesis.getVoices().find((v) => v.lang === u.lang || v.lang.startsWith(lang));
  if (voice) u.voice = voice;
  u.rate = 0.95;
  if (onEnd) {
    u.onend = onEnd;
    u.onerror = onEnd;
  }
  window.speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if (speechSupported()) window.speechSynthesis.cancel();
}

/** Text of the current readable section: the closest [data-read-aloud] region, else <main>. */
export function currentSectionText(): string {
  const el = document.querySelector<HTMLElement>("[data-read-aloud][data-active='true']") ?? document.querySelector<HTMLElement>("[data-read-aloud]") ?? document.getElementById("main");
  return el?.innerText ?? "";
}
