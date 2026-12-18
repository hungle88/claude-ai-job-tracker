import type { ErrorRequestHandler, RequestHandler } from "express";
import { z } from "zod";
import { AppError, type ErrorBody } from "../lib/errors.js";
import { logger } from "../lib/logger.js";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(new AppError(404, "NOT_FOUND", `Route ${req.method} ${req.path} not found`));
};

function isBodyParserError(err: unknown): err is { type: string; status: number } {
  return typeof err === "object" && err !== null && "type" in err && "status" in err;
}

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  let status = 500;
  let body: ErrorBody = { error: { code: "INTERNAL_ERROR", message: "Internal server error" } };

  if (err instanceof AppError) {
    status = err.status;
    body = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details === undefined ? {} : { details: err.details }),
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
  if (err instanceof AppError) {
    if (status >= 500) logger.warn(context, err.message);
  } else if (status >= 500) {
    logger.error(context, "Unhandled error");
  }

  res.status(status).json(body);
};
