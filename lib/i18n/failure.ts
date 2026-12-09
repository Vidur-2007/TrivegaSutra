import { en, type DictKey } from "./en";
import type { TFn } from "./index";

/** A run or re-plan failure in the reader's language: known codes are translated; anything else keeps the server's safe message. */
export function failureText(t: TFn, code: string | undefined, message: string | undefined): string {
  const key = `error.${code ?? ""}`;
  if (key in en) return t(key as DictKey);
  return message ?? t("error.run_failed");
}
