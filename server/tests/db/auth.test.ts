import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { hashSessionToken } from "../../src/modules/auth/session.js";
import { truncateAll } from "./helpers.js";

const PASSWORD = "correct horse battery staple";
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  await truncateAll();
  app = createApp(); // fresh rate-limit counters per test
});

afterAll(async () => {
  await prisma.$disconnect();
});

/** Returns the ct_session Set-Cookie header and the token inside it. */
function sessionCookie(res: request.Response): { header: string; token: string } {
  const raw = res.headers["set-cookie"] as unknown;
  const headers = Array.isArray(raw) ? (raw as string[]) : [];
  const header = headers.find((h) => h.startsWith("ct_session="));
  if (!header) throw new Error(`No ct_session cookie in ${JSON.stringify(headers)}`);
  const token = header.slice("ct_session=".length).split(";")[0] ?? "";
  return { header, token };
}

const asCookie = (token: string) => `ct_session=${token}`;

function registerUser(overrides: Record<string, unknown> = {}) {
  return request(app)
    .post("/api/auth/register")
    .send({ name: "Ada Example", email: "ada@example.com", password: PASSWORD, ...overrides });
}

function sessionRow(token: string) {
  return prisma.session.findUnique({ where: { tokenHash: hashSessionToken(token) } });
}

describe("POST /api/auth/register", () => {
  it("creates the user, signs them in, and never returns secrets", async () => {
    const res = await registerUser({ email: "  Ada@Example.COM " });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      user: {
        id: expect.any(String) as string,
        name: "Ada Example",
        email: "ada@example.com",
        createdAt: expect.any(String) as string,
      },
    });
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/passwordHash|argon2|tokenHash/);

    const { header, token } = sessionCookie(res);
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/SameSite=Lax/);
    expect(header).toMatch(/Path=\//);
    // Max-Age is the time left until expiry, measured just after the session row was written,
    // and Express rounds it down to whole seconds: 7 days is 604800, so 604799 or 604800.
    expect(header).toMatch(/Max-Age=60479\d|Max-Age=604800/);
    expect(header).not.toMatch(/Secure/); // development/test only; production is Secure + __Host-
    expect(body).not.toContain(token);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ada@example.com" } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(user.passwordHash).not.toContain(PASSWORD);
    const row = await sessionRow(token);
    expect(row?.userId).toBe(user.id);
    expect(row?.tokenHash).not.toBe(token);
  });

  it("rejects a duplicate email, ignoring case, with 409", async () => {
    await registerUser();
    const res = await registerUser({ email: "ADA@example.com" });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({
      error: { code: "CONFLICT", message: "An account with this email already exists" },
    });
    expect(await prisma.user.count()).toBe(1);
  });

  it.each([
    ["a short password", { password: "short" }, "password"],
    ["an invalid email", { email: "not-an-email" }, "email"],
    ["a blank name", { name: "   " }, "name"],
  ])("rejects %s with 400 and field details", async (_label, overrides, field) => {
    const res = await registerUser(overrides);
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty(`error.details.fieldErrors.${field}`);
    expect(await prisma.user.count()).toBe(0);
  });

  it("limits registrations to 5 per hour per IP", async () => {
    for (let i = 0; i < 5; i++) {
      const res = await registerUser({ email: `user${i}@example.com` });
      expect(res.status).toBe(201);
    }
    const res = await registerUser({ email: "user5@example.com" });
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ error: { code: "RATE_LIMITED" } });
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await registerUser();
  });

  it("signs in with the right credentials and returns the user only", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "ADA@example.com", password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ user: { email: "ada@example.com", name: "Ada Example" } });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|tokenHash/);
    expect(await sessionRow(sessionCookie(res).token)).not.toBeNull();
  });

  it("issues a new session and destroys the one the request arrived with", async () => {
    const first = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password: PASSWORD });
    const oldToken = sessionCookie(first).token;

    const second = await request(app)
      .post("/api/auth/login")
      .set("Cookie", asCookie(oldToken))
      .send({ email: "ada@example.com", password: PASSWORD });
    const newToken = sessionCookie(second).token;

    expect(newToken).not.toBe(oldToken);
    expect(await sessionRow(oldToken)).toBeNull();
    const meOld = await request(app).get("/api/auth/me").set("Cookie", asCookie(oldToken));
    expect(meOld.status).toBe(401);
    const meNew = await request(app).get("/api/auth/me").set("Cookie", asCookie(newToken));
    expect(meNew.status).toBe(200);
  });

  it("gives the same 401 for a wrong password and an unknown email, and sets no cookie", async () => {
    const wrongPassword = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password: "wrong password!!" });
    const unknownEmail = await request(app)
      .post("/api/auth/login")
      .send({ email: "nobody@example.com", password: PASSWORD });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body).toEqual({
        error: { code: "UNAUTHORIZED", message: "Invalid email or password" },
      });
      expect(res.headers["set-cookie"]).toBeUndefined();
    }
  });

  it("rejects a missing password with 400", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "ada@example.com" });
    expect(res.status).toBe(400);
  });

  it("blocks the 11th failed attempt in 15 minutes with 429", async () => {
    for (let i = 0; i < 10; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "ada@example.com", password: "wrong password!!" });
      expect(res.status).toBe(401);
    }
    const blocked = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(blocked.headers.ratelimit).toBeDefined();
  });

  it("does not count successful logins towards the limit", async () => {
    for (let i = 0; i < 12; i++) {
      const res = await request(app)
        .post("/api/auth/login")
        .send({ email: "ada@example.com", password: PASSWORD });
      expect(res.status).toBe(200);
    }
  });

  it("rejects a cross-origin login (CSRF) before checking credentials", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://evil.example.net")
      .send({ email: "ada@example.com", password: PASSWORD });
    expect(res.status).toBe(403);
  });
});

describe("POST /api/auth/logout", () => {
  it("deletes the session and clears the cookie", async () => {
    const { token } = sessionCookie(await registerUser());

    const res = await request(app).post("/api/auth/logout").set("Cookie", asCookie(token));
    expect(res.status).toBe(204);
    expect(sessionCookie(res).header).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(await sessionRow(token)).toBeNull();

    const me = await request(app).get("/api/auth/me").set("Cookie", asCookie(token));
    expect(me.status).toBe(401);
  });

  it("succeeds when already signed out", async () => {
    const res = await request(app).post("/api/auth/logout");
    expect(res.status).toBe(204);
  });

  it("only ends the current session", async () => {
    await registerUser();
    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password: PASSWORD });
    const other = await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password: PASSWORD });

    await request(app)
      .post("/api/auth/logout")
      .set("Cookie", asCookie(sessionCookie(login).token));
    const me = await request(app)
      .get("/api/auth/me")
      .set("Cookie", asCookie(sessionCookie(other).token));
    expect(me.status).toBe(200);
  });
});

describe("GET /api/auth/me and session expiry", () => {
  it("returns the signed-in user", async () => {
    const { token } = sessionCookie(await registerUser());
    const res = await request(app).get("/api/auth/me").set("Cookie", asCookie(token));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ user: { email: "ada@example.com" } });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|tokenHash/);
  });

  it.each([
    ["no cookie", undefined],
    ["an unknown token", asCookie("A".repeat(43))],
    ["a malformed token", asCookie("garbage")],
  ])("returns 401 with %s", async (_label, cookie) => {
    const req = request(app).get("/api/auth/me");
    const res = cookie ? await req.set("Cookie", cookie) : await req;
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: "UNAUTHORIZED", message: "Authentication required" },
    });
  });

  it("rejects an expired session, deletes it, and clears the cookie", async () => {
    const { token } = sessionCookie(await registerUser());
    await prisma.session.update({
      where: { tokenHash: hashSessionToken(token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const res = await request(app).get("/api/auth/me").set("Cookie", asCookie(token));
    expect(res.status).toBe(401);
    expect(sessionCookie(res).header).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(await sessionRow(token)).toBeNull();
  });

  it("slides the expiry forward on use after an hour, and refreshes the cookie", async () => {
    const { token } = sessionCookie(await registerUser());
    const where = { tokenHash: hashSessionToken(token) };
    await prisma.session.update({
      where,
      data: { lastUsedAt: new Date(Date.now() - 2 * HOUR), expiresAt: new Date(Date.now() + DAY) },
    });

    const res = await request(app).get("/api/auth/me").set("Cookie", asCookie(token));
    expect(res.status).toBe(200);
    expect(sessionCookie(res).header).toMatch(/Max-Age=60479\d/);
    const row = await prisma.session.findUniqueOrThrow({ where });
    expect(row.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * DAY);
  });

  it("does not write or reset the cookie when used again within the hour", async () => {
    const { token } = sessionCookie(await registerUser());
    const before = await prisma.session.findUniqueOrThrow({
      where: { tokenHash: hashSessionToken(token) },
    });
    const res = await request(app).get("/api/auth/me").set("Cookie", asCookie(token));
    expect(res.status).toBe(200);
    expect(res.headers["set-cookie"]).toBeUndefined();
    const after = await prisma.session.findUniqueOrThrow({ where: { id: before.id } });
    expect(after.lastUsedAt).toEqual(before.lastUsedAt);
  });

  it("caps the expiry at 30 days after the session was created", async () => {
    const { token } = sessionCookie(await registerUser());
    const createdAt = new Date(Date.now() - 29 * DAY);
    await prisma.session.update({
      where: { tokenHash: hashSessionToken(token) },
      data: { createdAt, lastUsedAt: new Date(Date.now() - 2 * HOUR) },
    });

    await request(app).get("/api/auth/me").set("Cookie", asCookie(token)).expect(200);
    const row = await prisma.session.findUniqueOrThrow({
      where: { tokenHash: hashSessionToken(token) },
    });
    expect(row.expiresAt.getTime()).toBe(createdAt.getTime() + 30 * DAY);
  });

  it("removes a user's expired sessions when they log in", async () => {
    const { token } = sessionCookie(await registerUser());
    await prisma.session.update({
      where: { tokenHash: hashSessionToken(token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await request(app)
      .post("/api/auth/login")
      .send({ email: "ada@example.com", password: PASSWORD })
      .expect(200);
    expect(await sessionRow(token)).toBeNull();
    expect(await prisma.session.count()).toBe(1);
  });
});
