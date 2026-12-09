/**
 * A run stopped on purpose with a message the organiser can read.
 * B's route (`safeFailure`) forwards `code` + `safeMessage` + `recoverable` into `run.failed`.
 * `code` must match /^[a-z_.]{2,40}$/.
 */
export class AgentRunError extends Error {
  readonly safeMessage: string;
  constructor(
    readonly code: string,
    safeMessage: string,
    readonly recoverable = true,
  ) {
    super(safeMessage);
    this.name = "AgentRunError";
    this.safeMessage = safeMessage;
  }
}

/** The string fields a thrown error may carry (AgentRunError, LlmError, Error). */
export interface ErrorFields {
  code?: string;
  safeMessage?: string;
  message?: string;
  detail?: string;
}

/** Reads the string fields of an unknown thrown value without casting; missing or non-string fields stay undefined. */
export function errorFields(e: unknown): ErrorFields {
  const field = (key: keyof ErrorFields): string | undefined => {
    const v = typeof e === "object" && e !== null ? Reflect.get(e, key) : undefined;
    return typeof v === "string" ? v : undefined;
  };
  return { code: field("code"), safeMessage: field("safeMessage"), message: field("message"), detail: field("detail") };
}
