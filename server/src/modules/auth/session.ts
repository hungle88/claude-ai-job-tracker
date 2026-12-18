import { createHash, randomBytes } from "node:crypto";
import type { CookieOptions } from "express";

/** Sliding expiry: a session lives 7 days past its last use, and never more than 30 days in total. */
export const SESSION_IDLE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const SESSION_ABSOLUTE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Refresh lastUsedAt/expiresAt at most this often, so ordinary requests don't write to the DB. */
export const SESSION_TOUCH_INTERVAL_MS = 60 * 60 * 1000;

// 32 random bytes in base64url (no padding) is always 43 characters from this alphabet.
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only this hash is stored, so a database leak does not expose usable session tokens. */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** `__Host-` makes browsers enforce Secure, Path=/ and no Domain; it requires HTTPS. */
export function sessionCookieName(production: boolean): string {
  return production ? "__Host-ct_session" : "ct_session";
}

/** Reads the session token from a Cookie header; returns undefined unless it is well-formed. */
export function readSessionToken(
  cookieHeader: string | undefined,
  name: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() !== name) continue;
    const value = part.slice(index + 1).trim();
    return TOKEN_PATTERN.test(value) ? value : undefined;
  }
  return undefined;
}

export function computeExpiry(createdAt: Date, now: Date): Date {
  return new Date(
    Math.min(now.getTime() + SESSION_IDLE_TTL_MS, createdAt.getTime() + SESSION_ABSOLUTE_TTL_MS),
  );
}

export function needsTouch(lastUsedAt: Date, now: Date): boolean {
  return now.getTime() - lastUsedAt.getTime() >= SESSION_TOUCH_INTERVAL_MS;
}

/** Attributes shared by setting and clearing the cookie (they must match to clear it). */
export function baseCookieOptions(production: boolean): CookieOptions {
  return { httpOnly: true, secure: production, sameSite: "lax", path: "/" };
}

export function sessionCookieOptions(
  production: boolean,
  expiresAt: Date,
  now: Date,
): CookieOptions {
  return {
    ...baseCookieOptions(production),
    maxAge: Math.max(0, expiresAt.getTime() - now.getTime()),
  };
}
