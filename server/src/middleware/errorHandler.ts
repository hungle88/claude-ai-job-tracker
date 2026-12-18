import type { ErrorRequestHandler, RequestHandler } from "express";
import { z } from "zod";
import { Prisma } from "../generated/prisma/client.js";
import { AppError, type ErrorBody } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", `Route ${req.method} ${req.path} not found`));
};

function isBodyParserError(err: unknown): err is { type: string; status: number } {
  return typeof err === "object" && err !== null && "type" in err && "status" in err;
}

// Prisma engine codes and, with the pg driver adapter, raw socket codes for an unreachable DB.
const DATABASE_UNAVAILABLE_CODES = new Set([
  "P1001",
  "P1002",
  "P1008",
  "P1017",
  "P2024",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "ENOTFOUND",
  "EAI_AGAIN",
]);

/** Maps database errors to API errors without exposing database messages to clients. */
function fromPrismaError(err: unknown): AppError | undefined {
  if (err instanceof Prisma.PrismaClientInitializationError) {
    return new AppError(503, "SERVICE_UNAVAILABLE", "Database unavailable");
  }
  if (!(err instanceof Prisma.PrismaClientKnownRequestError)) return undefined;
  if (DATABASE_UNAVAILABLE_CODES.has(err.code)) {
    return new AppError(503, "SERVICE_UNAVAILABLE", "Database unavailable");
  }
  switch (err.code) {
    case "P2002":
      return new AppError(409, "CONFLICT", "A record with these details already exists");
    case "P2003":
      return new AppError(409, "CONFLICT", "A related record does not exist");
    case "P2025":
      return new AppError(404, "NOT_FOUND", "Resource not found");
    default:
      return undefined;
  }
}

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  let status = 500;
  let body: ErrorBody = { error: { code: "INTERNAL_ERROR", message: "Internal server error" } };
  const appError = err instanceof AppError ? err : fromPrismaError(err);

  if (appError) {
    status = appError.status;
    body = {
      error: {
        code: appError.code,
        message: appError.message,
        ...(appError.details === undefined ? {} : { details: appError.details }),
      },
    };
  } else if (err instanceof z.ZodError) {
    status = 400;
    body = {
      error: { code: "VALIDATION_ERROR", message: "Invalid request", details: z.flattenError(err) },
    };
  } else if (isBodyParserError(err) && err.type === "entity.parse.failed") {
    status = 400;
    body = { error: { code: "VALIDATION_ERROR", message: "Malformed JSON body" } };
  } else if (isBodyParserError(err) && err.type === "entity.too.large") {
    status = 413;
    body = { error: { code: "PAYLOAD_TOO_LARGE", message: "Request body too large" } };
  }

  const requestId: unknown = res.locals.requestId;
  const context = { err, requestId, path: req.path };
  if (appError) {
    if (status >= 500) logger.warn(context, appError.message);
  } else if (status >= 500) {
    logger.error(context, "Unhandled error");
  }

  res.status(status).json(body);
};
