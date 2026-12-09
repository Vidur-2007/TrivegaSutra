import "server-only";

export type FetchJsonOptions = {
  timeoutMs?: number;
  /** extra attempts after the first (network errors, 429 and 5xx only) */
  retries?: number;
  /** response body cap in bytes */
  maxBytes?: number;
  signal?: AbortSignal;
  headers?: HeadersInit;
};

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET JSON with a per-attempt timeout, bounded retries with backoff, and a body size cap. */
export async function fetchJson<T = unknown>(url: string, opts: FetchJsonOptions = {}): Promise<T> {
  const { timeoutMs = 8_000, retries = 1, maxBytes = 1_000_000, signal, headers } = opts;
  let last: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) throw signal.reason ?? new Error("aborted");
    try {
      const timeout = AbortSignal.timeout(timeoutMs);
      const res = await fetch(url, { headers: { accept: "application/json", ...headers }, signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
      if (!res.ok) {
        const retryable = res.status === 429 || res.status >= 500;
        throw new HttpError(`HTTP ${res.status}`, res.status, retryable);
      }
      const declared = Number(res.headers.get("content-length") ?? "0");
      if (declared > maxBytes) throw new HttpError(`Response larger than ${maxBytes} bytes`, res.status, false);
      const text = await res.text();
      if (text.length > maxBytes) throw new HttpError(`Response larger than ${maxBytes} bytes`, res.status, false);
      return JSON.parse(text) as T;
    } catch (err) {
      last = err;
      const retryable = err instanceof HttpError ? err.retryable : !(err instanceof SyntaxError) && !signal?.aborted;
      if (!retryable || attempt === retries) break;
      await sleep(300 * 2 ** attempt);
    }
  }
  throw last;
}
