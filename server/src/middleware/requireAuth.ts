import type { RequestHandler, Response } from "express";
import { AppError } from "../lib/errors.js";
import { authenticate, type PublicUser } from "../modules/auth/auth.service.js";
import { clearSessionCookie, getSessionToken, setSessionCookie } from "../modules/auth/cookies.js";

const unauthorized = () => new AppError(401, "UNAUTHORIZED", "Authentication required");

/** Rejects requests without a valid, unexpired session; exposes the user as res.locals.auth. */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = getSessionToken(req);
  const result = token ? await authenticate(token) : undefined;
  if (!token || result?.status !== "valid") {
    // Harmless when no cookie was sent; removes a malformed, unknown or expired one.
    clearSessionCookie(res);
    next(unauthorized());
    return;
  }

  if (result.refreshed) setSessionCookie(res, token, result.expiresAt);
  res.locals.auth = { user: result.user, sessionId: result.sessionId };
  next();
};

/** For controllers behind requireAuth: the authenticated user, or a 401 if wiring is wrong. */
export function authUser(res: Response): PublicUser {
  const auth = res.locals.auth;
  if (!auth) throw unauthorized();
  return auth.user;
}
