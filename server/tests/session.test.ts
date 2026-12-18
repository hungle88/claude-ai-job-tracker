import { describe, expect, it } from "vitest";
import {
  baseCookieOptions,
  computeExpiry,
  generateSessionToken,
  hashSessionToken,
  needsTouch,
  readSessionToken,
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_IDLE_TTL_MS,
  sessionCookieName,
  sessionCookieOptions,
} from "../src/modules/auth/session.js";

const DAY = 24 * 60 * 60 * 1000;

describe("session tokens", () => {
  it("generates unique 43-character base64url tokens", () => {
    const tokens = new Set(Array.from({ length: 100 }, generateSessionToken));
    expect(tokens.size).toBe(100);
    for (const t of tokens) expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("hashes to 64 lowercase hex characters, deterministically, without containing the token", () => {
    const token = generateSessionToken();
    const hash = hashSessionToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
  });
});

describe("readSessionToken", () => {
  const token = generateSessionToken();

  it("finds the named cookie among others", () => {
    expect(readSessionToken(`a=1; ct_session=${token}; b=2`, "ct_session")).toBe(token);
  });

  it.each([
    ["no header", undefined],
    ["other cookies only", "a=1; b=2"],
    ["a malformed value", "ct_session=not-a-token"],
    ["a too-long value", `ct_session=${token}x`],
    ["a similarly named cookie", `xct_session=${token}`],
  ])("returns undefined for %s", (_label, header) => {
    expect(readSessionToken(header, "ct_session")).toBeUndefined();
  });
});

describe("expiry", () => {
  const created = new Date("2026-01-01T00:00:00Z");

  it("extends to 7 days after the last use", () => {
    const now = new Date(created.getTime() + 2 * DAY);
    expect(computeExpiry(created, now).getTime()).toBe(now.getTime() + SESSION_IDLE_TTL_MS);
  });

  it("never exceeds 30 days after creation", () => {
    const now = new Date(created.getTime() + 28 * DAY);
    expect(computeExpiry(created, now).getTime()).toBe(created.getTime() + SESSION_ABSOLUTE_TTL_MS);
  });

  it("touches at most once an hour", () => {
    const last = new Date("2026-01-01T00:00:00Z");
    expect(needsTouch(last, new Date(last.getTime() + 59 * 60_000))).toBe(false);
    expect(needsTouch(last, new Date(last.getTime() + 60 * 60_000))).toBe(true);
  });
});

describe("cookie attributes", () => {
  it("uses a __Host- prefixed, Secure cookie in production", () => {
    expect(sessionCookieName(true)).toBe("__Host-ct_session");
    expect(baseCookieOptions(true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  });

  it("uses a plain, non-Secure cookie in development (plain HTTP on localhost)", () => {
    expect(sessionCookieName(false)).toBe("ct_session");
    expect(baseCookieOptions(false)).toMatchObject({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
    });
  });

  it("sets Max-Age to the time left until expiry, never negative", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    expect(sessionCookieOptions(false, new Date(now.getTime() + DAY), now).maxAge).toBe(DAY);
    expect(sessionCookieOptions(false, new Date(now.getTime() - DAY), now).maxAge).toBe(0);
  });
});
