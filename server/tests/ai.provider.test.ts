import Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiProviderError } from "../src/modules/ai/ai.provider.js";
import {
  AI_EFFORT,
  createAnthropicProvider,
  FALLBACK_BETA,
  type MessagesApi,
} from "../src/modules/ai/anthropic.provider.js";

type BetaMessage = Anthropic.Beta.Messages.BetaMessage;

/** A response as the SDK returns it; only the fields the provider reads matter. */
function message(overrides: Partial<BetaMessage> = {}): BetaMessage {
  return {
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [{ type: "text", text: "Hello", citations: null }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 120, output_tokens: 45 },
    ...overrides,
  } as BetaMessage;
}

function fakeMessages(respond: () => Promise<BetaMessage>) {
  const create = vi.fn<MessagesApi["create"]>(respond);
  return { messages: { create }, create };
}

const request = { system: "Be brief.", input: "<resume>\nText\n</resume>", maxOutputTokens: 1000 };

beforeEach(() => {
  // Any real network call fails the test: these tests must never reach the paid API.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("network access is not allowed in tests"))),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Anthropic provider request", () => {
  it("sends the model, limits, system prompt, user input, effort and refusal fallback", async () => {
    const { messages, create } = fakeMessages(() => Promise.resolve(message()));
    const provider = createAnthropicProvider({
      apiKey: "test-key",
      model: "claude-opus-5-5",
      timeoutMs: 30_000,
      messages,
    });
    const controller = new AbortController();

    await provider.generate({ ...request, signal: controller.signal });

    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(
      {
        model: "claude-opus-5-5",
        max_tokens: 1000,
        system: "Be brief.",
        messages: [{ role: "user", content: "<resume>\nText\n</resume>" }],
        output_config: { effort: AI_EFFORT },
        betas: [FALLBACK_BETA],
        fallbacks: "default",
      },
      { signal: controller.signal, timeout: 30_000 },
    );
    expect(FALLBACK_BETA).toBe("server-side-fallback-2026-07-01");
  });

  it("returns the text, the model that answered and the token usage", async () => {
    const { messages } = fakeMessages(() =>
      Promise.resolve(
        message({
          model: "claude-opus-4-8", // a refusal fallback answered
          content: [
            { type: "thinking", thinking: "", signature: "sig" },
            { type: "text", text: "Part one. ", citations: null },
            { type: "text", text: "Part two.", citations: null },
          ] as BetaMessage["content"],
        }),
      ),
    );
    const provider = createAnthropicProvider({
      apiKey: "k",
      model: "claude-opus-5-5",
      timeoutMs: 1000,
      messages,
    });
    expect(await provider.generate(request)).toEqual({
      outcome: "complete",
      text: "Part one. Part two.",
      model: "claude-opus-4-8",
      usage: { inputTokens: 120, outputTokens: 45 },
    });
  });

  it.each([
    ["refusal", "refused"],
    ["max_tokens", "incomplete"],
    ["model_context_window_exceeded", "incomplete"],
    ["pause_turn", "incomplete"],
    ["stop_sequence", "complete"],
  ] as const)("treats stop_reason %s as %s, with no partial text", async (stopReason, outcome) => {
    const { messages } = fakeMessages(() => Promise.resolve(message({ stop_reason: stopReason })));
    const provider = createAnthropicProvider({
      apiKey: "k",
      model: "m",
      timeoutMs: 1000,
      messages,
    });
    const result = await provider.generate(request);
    expect(result.outcome).toBe(outcome);
    expect(result.text).toBe(outcome === "complete" ? "Hello" : "");
    expect(result.usage).toEqual({ inputTokens: 120, outputTokens: 45 }); // billed either way
  });
});

describe("Anthropic provider errors", () => {
  const headers = new Headers({ "request-id": "req_123" });
  const body = { type: "error", error: { type: "api_error", message: "provider detail" } };
  const detail = "provider detail";

  it.each([
    ["a connection timeout", () => new Anthropic.APIConnectionTimeoutError(), "timeout"],
    [
      "a network failure",
      () => new Anthropic.APIConnectionError({ message: "ECONNRESET" }),
      "unavailable",
    ],
    [
      "429",
      () => new Anthropic.RateLimitError(429, body, detail, headers, "rate_limit_error"),
      "rate_limited",
    ],
    [
      "529",
      () => new Anthropic.OverloadedError(529, body, detail, headers, "overloaded_error"),
      "overloaded",
    ],
    [
      "504",
      () => new Anthropic.GatewayTimeoutError(504, body, detail, headers, "timeout_error"),
      "timeout",
    ],
    [
      "500",
      () => new Anthropic.InternalServerError(500, body, detail, headers, "api_error"),
      "unavailable",
    ],
    [
      "401",
      () => new Anthropic.AuthenticationError(401, body, detail, headers, "authentication_error"),
      "misconfigured",
    ],
    [
      "402",
      () => new Anthropic.PaymentRequiredError(402, body, detail, headers, "billing_error"),
      "misconfigured",
    ],
    [
      "403",
      () => new Anthropic.PermissionDeniedError(403, body, detail, headers, "permission_error"),
      "misconfigured",
    ],
    [
      "404 (unknown model)",
      () => new Anthropic.NotFoundError(404, body, detail, headers, "not_found_error"),
      "misconfigured",
    ],
    [
      "400",
      () => new Anthropic.BadRequestError(400, body, detail, headers, "invalid_request_error"),
      "bad_request",
    ],
    [
      "413",
      () => new Anthropic.ContentTooLargeError(413, body, detail, headers, "invalid_request_error"),
      "bad_request",
    ],
  ] as const)("maps %s to %s", async (_, makeError, kind) => {
    const { messages } = fakeMessages(() => Promise.reject(makeError()));
    const provider = createAnthropicProvider({
      apiKey: "k",
      model: "m",
      timeoutMs: 1000,
      messages,
    });
    const error: unknown = await provider.generate(request).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AiProviderError);
    expect((error as AiProviderError).kind).toBe(kind);
    expect((error as AiProviderError).message).not.toContain("provider detail");
  });

  it("keeps the status, error type and request id for our logs", async () => {
    const { messages } = fakeMessages(() =>
      Promise.reject(new Anthropic.OverloadedError(529, body, detail, headers, "overloaded_error")),
    );
    const provider = createAnthropicProvider({
      apiKey: "k",
      model: "m",
      timeoutMs: 1000,
      messages,
    });
    const error = (await provider.generate(request).catch((e: unknown) => e)) as AiProviderError;
    expect(error.details).toEqual({ status: 529, type: "overloaded_error", requestId: "req_123" });
  });

  it("passes a caller's cancellation through unchanged", async () => {
    const abort = new Anthropic.APIUserAbortError();
    const { messages } = fakeMessages(() => Promise.reject(abort));
    const provider = createAnthropicProvider({
      apiKey: "k",
      model: "m",
      timeoutMs: 1000,
      messages,
    });
    await expect(provider.generate(request)).rejects.toBe(abort);
  });

  it("passes unknown errors through unchanged", async () => {
    const bug = new TypeError("bug");
    const { messages } = fakeMessages(() => Promise.reject(bug));
    const provider = createAnthropicProvider({
      apiKey: "k",
      model: "m",
      timeoutMs: 1000,
      messages,
    });
    await expect(provider.generate(request)).rejects.toBe(bug);
  });
});

describe("the real SDK client", () => {
  it("makes no request when the provider is created", () => {
    createAnthropicProvider({
      apiKey: "not-a-real-key",
      model: "claude-opus-5-5",
      timeoutMs: 1000,
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});
