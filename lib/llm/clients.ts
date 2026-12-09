/**
 * Chat model clients (spec 03 §2). Server-only.
 * `getModel` goes through a replaceable factory so tests can inject mocked models (no network).
 */
import "server-only";
import type { BaseMessage } from "@langchain/core/messages";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatGroq } from "@langchain/groq";
import type { ZodType } from "zod";
import { apiKey, modelId, type ModelRef } from "./env";

export type StructuredResult = { raw: unknown; parsed: unknown };

export interface StructuredRunnable {
  invoke(messages: BaseMessage[], options?: { signal?: AbortSignal }): Promise<StructuredResult>;
}

/** The one capability `structured()` needs from a chat model. */
export interface ChatModelLike {
  withStructuredOutput(schema: ZodType, config: { name: string; includeRaw: true }): StructuredRunnable;
}

export type ModelFactory = (ref: ModelRef, model: string) => ChatModelLike;

const defaultFactory: ModelFactory = (ref, model) => {
  if (ref.provider === "gemini") {
    // Retries are handled in structured() (429/5xx backoff), so the client does not retry.
    // The smart model thinks at LOW level: measured 2.9 s vs 5.5 s default on a small schema
    // (9 Dec 2026), which keeps the hero run inside its time budget.
    return new ChatGoogleGenerativeAI({
      model,
      apiKey: apiKey("gemini"),
      temperature: 0.3,
      maxOutputTokens: 8192,
      maxRetries: 0,
      ...(ref.slot === "MODEL_GEMINI_SMART" ? { thinkingConfig: { thinkingLevel: "LOW" as const } } : {}),
    }) as unknown as ChatModelLike;
  }
  return new ChatGroq({
    model,
    apiKey: apiKey("groq"),
    temperature: 0.3,
    // Groq counts input + max_tokens against tokens per minute (8,000 on the free tier); 8,192
    // made every request "too large" (413). A Mastermind call is about 3,300 input tokens, so 4,000 leaves room for reasoning.
    maxTokens: 4000,
    maxRetries: 0,
    timeout: ref.timeoutMs,
  }) as unknown as ChatModelLike;
};

let factory: ModelFactory = defaultFactory;

/** Tests only: replace the model factory; call with no argument to restore the real clients. */
export function setModelFactory(f?: ModelFactory): void {
  factory = f ?? defaultFactory;
}

/** The LangChain chat model and model id for a provider/slot reference. */
export function getModel(ref: ModelRef): { model: ChatModelLike; id: string } {
  const id = modelId(ref.slot);
  return { model: factory(ref, id), id };
}
