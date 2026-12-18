import { rateLimit, type Options } from "express-rate-limit";
import { AppError } from "../lib/errors.js";

// In-memory store: correct for a single server process. Multiple processes need a shared store.
const shared: Partial<Options> = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(429, "RATE_LIMITED", "Too many attempts. Please try again later."));
  },
};

/** 10 failed logins per 15 minutes per IP. Successful logins do not count. */
export function loginRateLimit() {
  return rateLimit({ ...shared, windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true });
}

/** 5 registration attempts per hour per IP. */
export function registerRateLimit() {
  return rateLimit({ ...shared, windowMs: 60 * 60_000, limit: 5 });
}
