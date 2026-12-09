"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2, Mic, Square, Wand2 } from "lucide-react";
import { LIMITS, type ParseResult } from "@/lib/contracts";
import { useLang, useT } from "@/lib/i18n";
import { ApiError, ApiUnavailableError, parse } from "@/lib/client/api";
import { startDictation, voiceInputSupported } from "@/lib/client/voice";

/** "Describe it instead" (spec 01 §3.1): free text or voice → /api/parse → the form fills itself. */
export function DescribeIt({ onParsed }: { onParsed: (r: ParseResult) => void }) {
  const t = useT();
  const [lang] = useLang();
  const id = useId();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // Feature detection must wait for the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCanListen(voiceInputSupported());
    return () => stopRef.current?.();
  }, []);

  const toggleMic = () => {
    if (listening) {
      stopRef.current?.();
      return;
    }
    setMsg(null);
    const prefix = text ? `${text.trim()} ` : "";
    const stop = startDictation(lang, {
      onText: (s) => setText((prefix + s).slice(0, LIMITS.freeTextMax)),
      onEnd: () => {
        setListening(false);
        stopRef.current = null;
      },
      onError: (code) => setMsg({ kind: "error", text: t(code === "denied" ? "describe.micDenied" : code === "no-speech" ? "describe.noSpeech" : "describe.micFailed") }),
    });
    if (!stop) {
      setMsg({ kind: "error", text: t("describe.micUnsupported") });
      return;
    }
    stopRef.current = stop;
    setListening(true);
  };

  const submit = async () => {
    if (!text.trim() || busy) return;
    stopRef.current?.();
    setBusy(true);
    setMsg(null);
    try {
      const r = await parse(text.trim(), lang);
      if (!r || typeof r !== "object" || !r.input) throw new ApiError(200, "bad_shape", "Unexpected answer");
      if (Object.keys(r.input).length === 0) setMsg({ kind: "info", text: t("describe.none") });
      onParsed({ input: r.input, missing: Array.isArray(r.missing) ? r.missing : [] });
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof ApiUnavailableError ? t("describe.unavailable") : t("describe.failed", { msg: err instanceof Error ? err.message : "" }) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-white/4 p-4">
      <label htmlFor={`${id}-text`} className="text-sm font-semibold text-ivory">
        {t("describe.label")}
      </label>
      <textarea
        id={`${id}-text`}
        rows={4}
        lang={lang}
        maxLength={LIMITS.freeTextMax}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("describe.placeholder")}
        aria-describedby={msg ? `${id}-msg` : undefined}
        className="w-full rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-base text-ivory placeholder:text-mist/70"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void submit()} disabled={busy || !text.trim()} className="tap pill inline-flex items-center gap-2 bg-ivory px-4 text-sm font-semibold text-ink disabled:opacity-60">
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Wand2 aria-hidden className="size-4" />}
          {busy ? t("describe.filling") : t("describe.fill")}
        </button>
        {canListen && (
          <button type="button" onClick={toggleMic} aria-pressed={listening} className={`tap pill inline-flex items-center gap-2 border px-4 text-sm font-semibold ${listening ? "border-devil-light bg-devil/20 text-ivory" : "border-white/20 text-ivory hover:bg-white/10"}`}>
            {listening ? <Square aria-hidden className="size-4" /> : <Mic aria-hidden className="size-4" />}
            {listening ? t("describe.micStop") : t("describe.mic")}
          </button>
        )}
        {listening && (
          <span className="text-sm text-mist" aria-live="polite">
            {t("describe.listening")}
          </span>
        )}
        <span className="ml-auto font-mono text-xs text-mist">
          {text.length}/{LIMITS.freeTextMax}
        </span>
      </div>
      {msg && (
        <p id={`${id}-msg`} role={msg.kind === "error" ? "alert" : "status"} className={`text-sm ${msg.kind === "error" ? "text-devil-light" : "text-mist"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
