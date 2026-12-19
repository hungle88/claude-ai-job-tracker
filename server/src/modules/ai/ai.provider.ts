import type { z } from "zod";

/** Tokens one request used, as reported by the provider. */
export interface AiUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface AiGenerateRequest {
  /** Instructions. Never contains user-supplied text. */
  system: string;
  /** The user message: the user's text, already delimited by the service. */
  input: string;
  maxOutputTokens: number;
  /** Asks for JSON in this shape. The service still validates the reply itself. */
  outputSchema?: z.ZodType;
  signal?: AbortSignal;
}

/**
 * complete: a full answer. refused: the model declined (safety). incomplete: it stopped early,
 * usually at the output token limit, so the text is unusable.
 */
export type AiOutcome = "complete" | "refused" | "incomplete";

export interface AiResult {
  outcome: AiOutcome;
  text: string;
  /** The model that answered (a refusal fallback may answer instead of the configured one). */
  model: string;
  usage: AiUsage;
}

/**
 * timeout: no answer in time. rate_limited / overloaded / unavailable: try again later.
 * misconfigured: our key, billing, permissions or model id. bad_request: our request is invalid.
 */
export type AiProviderErrorKind =
  "timeout" | "rate_limited" | "overloaded" | "unavailable" | "misconfigured" | "bad_request";

/** A provider failure. `details` are for our logs only, never for clients. */
export class AiProviderError extends Error {
  constructor(
    readonly kind: AiProviderErrorKind,
    readonly details: { status?: number; type?: string | null; requestId?: string | null } = {},
  ) {
    super(`AI provider error: ${kind}`);
    this.name = "AiProviderError";
  }
}

/** What the AI service needs from a model provider; tests substitute a fake. */
export interface AiProvider {
  readonly model: string;
  generate(request: AiGenerateRequest): Promise<AiResult>;
}
