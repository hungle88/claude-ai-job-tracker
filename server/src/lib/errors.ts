export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "SERVICE_UNAVAILABLE"
  | "UPSTREAM_ERROR"
  | "INTERNAL_ERROR"
  // AI features (src/modules/ai)
  | "AI_UNAVAILABLE"
  | "AI_TIMEOUT"
  | "AI_ERROR"
  | "AI_QUOTA_EXCEEDED"
  | "AI_INVALID_OUTPUT"
  | "AI_CANCELLED"
  | "AI_BUSY"
  | "AI_REFUSED"
  | "AI_INCOMPLETE";

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "AppError";
  }

  static notFound(message = "Resource not found"): AppError {
    return new AppError(404, "NOT_FOUND", message);
  }
}

export interface ErrorBody {
  error: { code: ErrorCode; message: string; details?: unknown };
}
