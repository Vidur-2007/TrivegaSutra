import { StreamEventSchema, type StreamEvent } from "@/lib/contracts";

/**
 * Splits a byte/text stream into complete lines. Chunks may end mid-line or mid-character;
 * the partial tail is kept until the next chunk (or flush).
 */
export class LineBuffer {
  private buf = "";

  push(chunk: string): string[] {
    this.buf += chunk;
    const parts = this.buf.split("\n");
    this.buf = parts.pop() ?? "";
    return parts.map((l) => l.replace(/\r$/, "")).filter((l) => l.trim() !== "");
  }

  /** Remaining text after the stream ends (a last line without a trailing newline). */
  flush(): string[] {
    const rest = this.buf.replace(/\r$/, "");
    this.buf = "";
    return rest.trim() ? [rest] : [];
  }
}

export type ParsedLine = { ok: true; event: StreamEvent } | { ok: false; error: string; line: string };

/** Parses one NDJSON line and validates it against the contract's StreamEvent schema. */
export function parseEventLine(line: string): ParsedLine {
  let json: unknown;
  try {
    json = JSON.parse(line);
  } catch {
    return { ok: false, error: "invalid JSON", line };
  }
  const r = StreamEventSchema.safeParse(json);
  return r.success ? { ok: true, event: r.data } : { ok: false, error: r.error.issues[0]?.message ?? "invalid event", line };
}

/** Reads an NDJSON response body, calling onEvent for every valid event. Invalid lines are skipped. */
export async function readNdjson(body: ReadableStream<Uint8Array>, onEvent: (e: StreamEvent) => void, signal?: AbortSignal) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const lines = new LineBuffer();
  const handle = (line: string) => {
    const p = parseEventLine(line);
    if (p.ok) onEvent(p.event);
    else if (process.env.NODE_ENV !== "production") console.warn(`[ndjson] skipped line: ${p.error}`);
  };
  try {
    for (;;) {
      if (signal?.aborted) throw signal.reason ?? new DOMException("Aborted", "AbortError");
      const { done, value } = await reader.read();
      if (done) break;
      for (const l of lines.push(decoder.decode(value, { stream: true }))) handle(l);
    }
    for (const l of lines.push(decoder.decode())) handle(l);
    for (const l of lines.flush()) handle(l);
  } finally {
    reader.releaseLock();
  }
}
