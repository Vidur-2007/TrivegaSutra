"use client";

import type { Language } from "@/lib/contracts";

/** Minimal shape of the Web Speech recognition API (prefixed in Chrome/Safari, absent in Firefox). */
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

const LOCALE: Record<Language, string> = { en: "en-IN", hi: "hi-IN", te: "te-IN" };

function ctor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const voiceInputSupported = () => ctor() !== null;

export type VoiceHandlers = {
  /** Called with the full transcript so far (final text plus the current guess). */
  onText: (text: string) => void;
  onEnd: () => void;
  onError: (code: "denied" | "no-speech" | "other") => void;
};

/** Starts dictation in the given language; returns a stop function, or null when unsupported. */
export function startDictation(lang: Language, h: VoiceHandlers): (() => void) | null {
  const C = ctor();
  if (!C) return null;
  const r = new C();
  r.lang = LOCALE[lang];
  r.interimResults = true;
  r.continuous = true;
  let finalText = "";
  r.onresult = (e) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (res.isFinal) finalText += res[0].transcript;
      else interim += res[0].transcript;
    }
    h.onText((finalText + interim).trim());
  };
  r.onerror = (e) => h.onError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "denied" : e.error === "no-speech" ? "no-speech" : "other");
  r.onend = () => h.onEnd();
  try {
    r.start();
  } catch {
    return null;
  }
  return () => r.stop();
}
