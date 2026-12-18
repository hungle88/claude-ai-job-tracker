import { describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "../src/api/http";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("apiRequest", () => {
  it("sends credentials and JSON, and returns the parsed body", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);

    const data = await apiRequest<{ ok: boolean }>("/things", { method: "POST", body: { a: 1 } });

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/things",
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({ a: 1 }),
        headers: { Accept: "application/json", "Content-Type": "application/json" },
      }),
    );
  });

  it("does not send a Content-Type or body on GET", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, {}));
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/things");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.body).toBeUndefined();
    expect(init.headers).toEqual({ Accept: "application/json" });
  });

  it("throws ApiError with the server's code, message and details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        jsonResponse(409, {
          error: { code: "CONFLICT", message: "Email taken", details: { f: 1 } },
        }),
      ),
    );
    const err = await apiRequest("/x").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      status: 409,
      code: "CONFLICT",
      message: "Email taken",
      details: { f: 1 },
    });
  });

  it("throws a generic ApiError when the error body is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 502 })));
    await expect(apiRequest("/x")).rejects.toMatchObject({ status: 502, code: "UNKNOWN_ERROR" });
  });

  it("maps network failures to status 0", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(apiRequest("/x")).rejects.toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });

  it("rethrows aborts unchanged", async () => {
    const abort = new DOMException("aborted", "AbortError");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abort));
    await expect(apiRequest("/x")).rejects.toBe(abort);
  });

  it("uses the unversioned /api base when asked", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(200, { status: "ok" }));
    vi.stubGlobal("fetch", fetchMock);
    await apiRequest("/health", { base: "/api" });
    expect(fetchMock).toHaveBeenCalledWith("/api/health", expect.anything());
  });

  it("returns undefined for 204 No Content", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(apiRequest("/x", { method: "DELETE" })).resolves.toBeUndefined();
  });
});
