import { vi } from "vitest";

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
  /** The request's AbortSignal, to check that obsolete requests are cancelled. */
  signal: AbortSignal | undefined;
}

type Handler = () => Response | Promise<Response>;

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function apiError(status: number, code: string, message: string, details?: unknown) {
  return json(status, { error: { code, message, ...(details === undefined ? {} : { details }) } });
}

export const testUser = {
  id: "cmuser000000000000000000001",
  name: "Ada Lovelace",
  email: "ada@example.com",
  createdAt: "2026-12-01T00:00:00.000Z",
};

export const emptyJobsPage = { data: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 } };

/** Signed in, with no applications (pages that load data get a valid, empty answer). */
export const signedIn = {
  "GET /api/auth/me": () => json(200, { user: testUser }),
  "GET /api/jobs?page=1&pageSize=20": () => json(200, emptyJobsPage),
};
export const signedOut = {
  "GET /api/auth/me": () => apiError(401, "UNAUTHORIZED", "Authentication required"),
};

/**
 * Replaces fetch with a router keyed by "METHOD /path" (query string included). Unmatched
 * requests fail the test loudly with a 500 so a missing handler is obvious.
 */
export function mockApi(routes: Record<string, Handler>) {
  const calls: ApiCall[] = [];
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? "GET";
    const body: unknown = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ method, path: url, body, signal: init?.signal ?? undefined });
    const handler = routes[`${method} ${url}`];
    if (!handler) {
      return Promise.resolve(apiError(500, "INTERNAL_ERROR", `No mock for ${method} ${url}`));
    }
    return Promise.resolve(handler());
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, calls };
}
