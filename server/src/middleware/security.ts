import cors from "cors";
import type { Request, RequestHandler } from "express";
import { AppError } from "../lib/errors.js";

const STATE_CHANGING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CORS for the configured origins only. Unlisted origins get no CORS headers, so browsers block
 * them. With an empty list the API is same-origin only (dev goes through the Vite proxy).
 */
export function corsMiddleware(allowedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);
  return cors({
    origin: (origin, callback) => {
      callback(null, origin !== undefined && allowed.has(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id"],
    maxAge: 600,
  });
}

function ownOrigin(req: Request): string | undefined {
  const host = req.get("host");
  return host ? `${req.protocol}://${host}` : undefined;
}

/**
 * CSRF defence for state-changing requests:
 * - an Origin header, when present, must be this server's own origin or an allowed origin (403);
 * - a request body must be JSON (415), which plain HTML forms cannot send.
 * Requests without an Origin header (curl, server-to-server) are not browser CSRF and pass.
 */
export function csrfProtection(allowedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);
  return (req, _res, next) => {
    if (!STATE_CHANGING.has(req.method)) {
      next();
      return;
    }

    const origin = req.get("origin");
    if (origin !== undefined && origin !== ownOrigin(req) && !allowed.has(origin)) {
      next(new AppError(403, "FORBIDDEN", "Cross-origin request blocked"));
      return;
    }

    const hasBody = Number(req.get("content-length") ?? 0) > 0 || req.get("transfer-encoding");
    if (hasBody && !req.is("application/json")) {
      next(new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Request body must be application/json"));
      return;
    }

    next();
  };
}

/** API responses can contain personal data: never let browsers or proxies cache them. */
export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};
