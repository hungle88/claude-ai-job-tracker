import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiError, apiRequest, errorMessage, isTransientError } from "../src/api/http";
import { apiError, json } from "./support/fakeApi";

const okSchema = z.object({ ok: z.boolean() });

/** A fetch that never answers, only rejecting (like the real one) when its signal aborts. */
function hangingFetch() {
  return vi.fn(
    (_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        if (init?.signal?.aborted) {
          reject(init.signal.reason as Error);
          return;
        }
        init?.signal?.addEventListener("abort", () => {
          reject(init.signal?.reason as Error);
        });
      }),
  );
}

describe("apiRequest", () => {
  it("sends the cookie and JSON, and returns the validated body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ok: true, extra: "ignored" }));
    vi.stubGlobal("fetch", fetchMock);

    const data = await apiRequest("/things", { method: "POST", body: { a: 1 }, schema: okSchema });

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/things",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ a: 1 }),
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        signal: expect.any(AbortSignal) as AbortSignal,
      }),
    );
  });

  it("sends no Content-Type or body on GET", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/things", { schema: okSchema });
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    expect(init.headers).toEqual({ Accept: "application/json" });
  });

  it("rejects a 2xx body that doesn't match the schema as INVALID_RESPONSE", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { ok: "yes" })));
    await expect(apiRequest("/x", { schema: okSchema })).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
      code: "INVALID_RESPONSE",
    });
  });

  it("rejects a 2xx non-JSON body as INVALID_RESPONSE", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 200 })));
    await expect(apiRequest("/x", { schema: okSchema })).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    });
  });

  it("resolves to undefined without a schema, for 204 and for a body it doesn't need", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(apiRequest("/x", { method: "DELETE" })).resolves.toBeUndefined();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(200, { anything: 1 })));
    await expect(apiRequest("/x", { method: "POST" })).resolves.toBeUndefined();
  });

  it("throws ApiError with the server's status, code, message and details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(apiError(409, "CONFLICT", "Email taken", { f: 1 })),
    );
    const err = await apiRequest("/x").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 409, code: "CONFLICT", message: "Email taken" });
    expect((err as ApiError).details).toEqual({ f: 1 });
  });

  it("throws a generic ApiError when an error body isn't the API's shape", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })));
    await expect(apiRequest("/x")).rejects.toMatchObject({ status: 502, code: "UNKNOWN_ERROR" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(500, { message: "nope" })));
    await expect(apiRequest("/x")).rejects.toMatchObject({ status: 500, code: "UNKNOWN_ERROR" });
  });

  it("maps network failures to status 0 NETWORK_ERROR", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(apiRequest("/x")).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("rethrows a caller's abort unchanged instead of an ApiError", async () => {
    vi.stubGlobal("fetch", hangingFetch());
    const controller = new AbortController();
    const request = apiRequest("/x", { signal: controller.signal });
    controller.abort();
    const err = await request.catch((e: unknown) => e);
    expect(err).not.toBeInstanceOf(ApiError);
    expect(err).toBe(controller.signal.reason);
  });

  it("rejects immediately when the caller's signal is already aborted", async () => {
    const fetchMock = hangingFetch();
    vi.stubGlobal("fetch", fetchMock);
    const err = await apiRequest("/x", { signal: AbortSignal.abort() }).catch((e: unknown) => e);
    expect(err).not.toBeInstanceOf(ApiError);
  });

  it("turns a timeout into status 0 TIMEOUT", async () => {
    vi.stubGlobal("fetch", hangingFetch());
    await expect(apiRequest("/x", { timeoutMs: 20 })).rejects.toMatchObject({
      status: 0,
      code: "TIMEOUT",
    });
  });

  it("times out even when the caller passes its own signal", async () => {
    vi.stubGlobal("fetch", hangingFetch());
    const controller = new AbortController();
    await expect(
      apiRequest("/x", { timeoutMs: 20, signal: controller.signal }),
    ).rejects.toMatchObject({ code: "TIMEOUT" });
  });
});

describe("ApiError.fieldErrors", () => {
  it("returns the first message for each field", () => {
    const err = new ApiError(400, "VALIDATION_ERROR", "Invalid request", {
      formErrors: [],
      fieldErrors: { email: ["Enter a valid email address", "second"], name: [] },
    });
    expect(err.fieldErrors()).toEqual({ email: "Enter a valid email address" });
  });

  it("returns {} when details are missing or not field errors", () => {
    expect(new ApiError(400, "X", "m").fieldErrors()).toEqual({});
    expect(new ApiError(400, "X", "m", { fieldErrors: "nope" }).fieldErrors()).toEqual({});
  });
});

describe("errorMessage", () => {
  it.each([
    [new ApiError(0, "NETWORK_ERROR", "x"), /unable to reach the server/i],
    [new ApiError(0, "TIMEOUT", "x"), /took too long/i],
    [new ApiError(200, "INVALID_RESPONSE", "x"), /unexpected response/i],
    [new ApiError(503, "SERVICE_UNAVAILABLE", "Database unavailable"), /on our side/i],
    [new ApiError(500, "INTERNAL_ERROR", "stack trace here"), /on our side/i],
    [new ApiError(418, "UNKNOWN_ERROR", "Request failed (418)"), /^Something went wrong/],
    [new ApiError(429, "RATE_LIMITED", "Too many attempts."), /^Too many attempts\.$/],
    [new ApiError(401, "UNAUTHORIZED", "Invalid email or password"), /^Invalid email/],
    [
      new ApiError(504, "AI_TIMEOUT", "The AI service took too long to respond."),
      /^The AI service took/,
    ],
    [
      new ApiError(502, "AI_INVALID_OUTPUT", "The AI returned an unusable answer."),
      /^The AI returned/,
    ],
    [new Error("internal detail"), /^Something went wrong/],
    ["a string", /^Something went wrong/],
  ])("gives a safe message for %o", (error, expected) => {
    expect(errorMessage(error)).toMatch(expected);
  });

  it("never exposes a 5xx server message", () => {
    expect(errorMessage(new ApiError(500, "INTERNAL_ERROR", "SELECT * FROM users"))).not.toMatch(
      /SELECT/,
    );
  });
});

describe("isTransientError", () => {
  it("is true only for no-response and 5xx ApiErrors", () => {
    expect(isTransientError(new ApiError(0, "NETWORK_ERROR", "x"))).toBe(true);
    expect(isTransientError(new ApiError(503, "SERVICE_UNAVAILABLE", "x"))).toBe(true);
    expect(isTransientError(new ApiError(404, "NOT_FOUND", "x"))).toBe(false);
    expect(isTransientError(new ApiError(200, "INVALID_RESPONSE", "x"))).toBe(false);
    expect(isTransientError(new Error("x"))).toBe(false);
  });
});
