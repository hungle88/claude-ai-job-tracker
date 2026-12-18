import type { Request, Response } from "express";
import { env } from "../../config/env.js";
import {
  baseCookieOptions,
  readSessionToken,
  sessionCookieName,
  sessionCookieOptions,
} from "./session.js";

const production = env.NODE_ENV === "production";
const cookieName = sessionCookieName(production);

export function getSessionToken(req: Request): string | undefined {
  return readSessionToken(req.get("cookie"), cookieName);
}

export function setSessionCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(cookieName, token, sessionCookieOptions(production, expiresAt, new Date()));
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(cookieName, baseCookieOptions(production));
}
