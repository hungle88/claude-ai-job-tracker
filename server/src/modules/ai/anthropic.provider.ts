import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AiProviderError } from "./ai.provider.js";
import type { AiGenerateRequest, AiOutcome, AiProvider, AiResult } from "./ai.provider.js";

// Model-level settings live here, in one place. The model id itself comes from ANTHROPIC_MODEL.
/** Thinking depth; Claude Opus 5.5 always thinks, and its thinking counts toward max_tokens. */
export const AI_EFFORT = "medium";
/** On a safety decline, the API retries on Anthropic's recommended fallback model in one call. */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";
/** One retry for 429, 5xx and network errors. Both attempts together stay within the timeout. */
export const MAX_RETRIES = 1;

type CreateParams = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
type BetaMessage = Anthropic.Beta.Messages.BetaMessage;

/** The one SDK call we make; tests pass a fake. */
export interface MessagesApi {
  create(
    params: CreateParams,
    options: { signal?: AbortSignal; timeout: number },
  ): Promise<BetaMessage>;
}

export interface AnthropicProviderOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  /** For tests. Defaults to the real SDK client. */
  messages?: MessagesApi;
}

function outcomeOf(stopReason: string | null): AiOutcome {
  if (stopReason === "refusal") return "refused";
  if (stopReason === "end_turn" || stopReason === "stop_sequence") return "complete";
  return "incomplete"; // max_tokens, model_context_window_exceeded, or anything unexpected
}

/** A guard, not a bare instanceof: instanceof on the generic class narrows to APIError<any>. */
function isApiError(error: unknown): error is Anthropic.APIError {
  return error instanceof Anthropic.APIError;
}

/** Classifies SDK errors by their typed classes, never by message text. */
function toProviderError(error: unknown, deadline: AbortSignal): unknown {
  if (error instanceof Anthropic.APIUserAbortError) {
    // Our overall deadline passed, or the caller cancelled (passed through unchanged).
    return deadline.aborted ? new AiProviderError("timeout") : error;
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) return new AiProviderError("timeout");
  if (error instanceof Anthropic.APIConnectionError) return new AiProviderError("unavailable");
  if (!isApiError(error)) return error;
  const details = { status: error.status, type: error.type, requestId: error.requestID };
  if (error instanceof Anthropic.RateLimitError)
    return new AiProviderError("rate_limited", details);
  if (error instanceof Anthropic.OverloadedError) return new AiProviderError("overloaded", details);
  if (error instanceof Anthropic.GatewayTimeoutError)
    return new AiProviderError("timeout", details);
  if (error instanceof Anthropic.InternalServerError) {
    return new AiProviderError("unavailable", details);
  }
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError ||
    error instanceof Anthropic.PaymentRequiredError ||
    error instanceof Anthropic.NotFoundError
  ) {
    return new AiProviderError("misconfigured", details);
  }
  return new AiProviderError("bad_request", details);
}

function sdkMessages(apiKey: string, timeoutMs: number): MessagesApi {
  // The key is passed explicitly, so the SDK never falls back to ANTHROPIC_AUTH_TOKEN or a
  // developer's `ant auth login` profile.
  const client = new Anthropic({ apiKey, maxRetries: MAX_RETRIES, timeout: timeoutMs });
  return {
    create: (params, requestOptions) => client.beta.messages.create(params, requestOptions),
  };
}

export function createAnthropicProvider(options: AnthropicProviderOptions): AiProvider {
  const messages = options.messages ?? sdkMessages(options.apiKey, options.timeoutMs);

  return {
    model: options.model,
    async generate(request: AiGenerateRequest): Promise<AiResult> {
      // One deadline for the whole call: the retry gets only what is left of the timeout.
      const deadline = AbortSignal.timeout(options.timeoutMs);
      const signal = request.signal ? AbortSignal.any([request.signal, deadline]) : deadline;
      // Limits such as maxLength become descriptions in the schema sent; the service enforces them.
      const format = request.outputSchema
        ? { type: "json_schema" as const, schema: betaZodOutputFormat(request.outputSchema).schema }
        : undefined;
      let response: BetaMessage;
      try {
        response = await messages.create(
          {
            model: options.model,
            max_tokens: request.maxOutputTokens,
            system: request.system,
            messages: [{ role: "user", content: request.input }],
            output_config: format ? { effort: AI_EFFORT, format } : { effort: AI_EFFORT },
            betas: [FALLBACK_BETA],
            fallbacks: "default",
          },
          { signal, timeout: options.timeoutMs },
        );
      } catch (error) {
        throw toProviderError(error, deadline);
      }
      // Check why it stopped before reading the content.
      const outcome = outcomeOf(response.stop_reason);
      const text = response.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join("");
      return {
        outcome,
        text: outcome === "complete" ? text : "",
        model: response.model,
        usage: {
          inputTokens: response.usage.input_tokens,
          outputTokens: response.usage.output_tokens,
        },
      };
    },
  };
}
