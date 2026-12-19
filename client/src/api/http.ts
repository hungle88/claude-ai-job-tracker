import { z } from "zod";

/**
 * Client-side codes, used when no server error body is available. Server errors keep the code
 * the API sent (VALIDATION_ERROR, UNAUTHORIZED, NOT_FOUND, CONFLICT, RATE_LIMITED, ...).
 */
export type ClientErrorCode = "NETWORK_ERROR" | "TIMEOUT" | "INVALID_RESPONSE" | "UNKNOWN_ERROR";

/** Error shape returned by the Claude AI Job Tracker API: { error: { code, message, details? } }. */
export class ApiError extends Error {
  constructor(
    /** HTTP status, or 0 when no response arrived (network failure or timeout). */
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Per-field messages from a 400/409 response (`details.fieldErrors`), or {} if there are none. */
  fieldErrors(): Partial<Record<string, string>> {
    const parsed = fieldErrorsSchema.safeParse(this.details);
    if (!parsed.success) return {};
    const result: Partial<Record<string, string>> = {};
    for (const [field, messages] of Object.entries(parsed.data.fieldErrors)) {
      const first = messages?.[0];
      if (first !== undefined) result[field] = first;
    }
    return result;
  }
}

const fieldErrorsSchema = z.object({
  fieldErrors: z.record(z.string(), z.array(z.string()).optional()),
});

const errorBodySchema = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});

export const API_BASE = "/api";
export const DEFAULT_TIMEOUT_MS = 30_000;

interface BaseOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** Cancels the request; an abort is rethrown unchanged, never turned into an ApiError. */
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Calls the API with the session cookie (HttpOnly, sent by the browser) and validates the JSON
 * response against `schema`. Without a schema the body is ignored and the call resolves to
 * undefined (for 204 endpoints such as logout and delete).
 *
 * Throws ApiError for non-2xx responses, a response that doesn't match the schema
 * (INVALID_RESPONSE), a timeout (status 0, TIMEOUT) and network failures (status 0, NETWORK_ERROR).
 */
export async function apiRequest<S extends z.ZodType>(
  path: string,
  options: BaseOptions & { schema: S },
): Promise<z.output<S>>;
export async function apiRequest(
  path: string,
  options?: BaseOptions & { schema?: undefined },
): Promise<undefined>;
export async function apiRequest(
  path: string,
  options: BaseOptions & { schema?: z.ZodType } = {},
): Promise<unknown> {
  const { method = "GET", body, signal, schema, timeoutMs = DEFAULT_TIMEOUT_MS } = options;
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  let data: unknown;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: combined,
    });
    data = response.status === 204 ? undefined : await readJson(response);
  } catch (cause) {
    if (signal?.aborted) throw cause; // the caller cancelled: not an error to show
    if (timeout.aborted) {
      throw new ApiError(0, "TIMEOUT", "The server took too long to respond.");
    }
    throw new ApiError(0, "NETWORK_ERROR", "Unable to reach the server. Check your connection.");
  }

  if (!response.ok) {
    const parsed = errorBodySchema.safeParse(data);
    if (parsed.success) {
      const { code, message, details } = parsed.data.error;
      throw new ApiError(response.status, code, message, details);
    }
    throw new ApiError(response.status, "UNKNOWN_ERROR", `Request failed (${response.status})`);
  }

  if (!schema) return undefined;
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new ApiError(
      response.status,
      "INVALID_RESPONSE",
      "Received an unexpected response from the server.",
    );
  }
  return parsed.data;
}

/** Parses a JSON body; a non-JSON body (an HTML proxy error page, say) becomes null. */
async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === "") return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/** True for failures that may succeed on retry: no response, or a server-side (5xx) error. */
export function isTransientError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}

/** A message that is safe and useful to show the user for any thrown value. */
export function errorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Please try again.";
  if (error.code === "NETWORK_ERROR") {
    return "Unable to reach the server. Check your connection and try again.";
  }
  if (error.code === "TIMEOUT") return "The server took too long to respond. Please try again.";
  if (error.code === "INVALID_RESPONSE") {
    return "Received an unexpected response from the server. Please try again.";
  }
  // AI errors (502 AI_INVALID_OUTPUT, 503 AI_UNAVAILABLE, 504 AI_TIMEOUT, ...) are written for
  // users and say what happened better than a generic server error.
  if (error.code.startsWith("AI_")) return error.message;
  if (error.status >= 500) return "Something went wrong on our side. Please try again shortly.";
  if (error.code === "UNKNOWN_ERROR") return "Something went wrong. Please try again.";
  // 4xx messages from the API are written for users and never contain internal details.
  return error.message;
}
