import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/prisma.js", () => ({ prisma: { $queryRaw: vi.fn() } }));

const { createApp } = await import("../src/app.js");
const app = createApp();

// vitest.config.ts sets CORS_ORIGINS=https://app.example.com
const ALLOWED = "https://app.example.com";
const BLOCKED = "https://evil.example.net";

describe("CORS", () => {
  it("allows a configured origin with credentials and exposes X-Request-Id", async () => {
    const res = await request(app).get("/api/health").set("Origin", ALLOWED);
    expect(res.headers["access-control-allow-origin"]).toBe(ALLOWED);
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
    expect(res.headers["access-control-expose-headers"]).toBe("X-Request-Id");
  });

  it("sends no CORS headers to an unlisted origin", async () => {
    const res = await request(app).get("/api/health").set("Origin", BLOCKED);
    expect(res.status).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
  });

  it("answers a preflight from an allowed origin with 204", async () => {
    const res = await request(app)
      .options("/api/anything")
      .set("Origin", ALLOWED)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "Content-Type");
    expect(res.status).toBe(204);
    expect(res.headers["access-control-allow-methods"]).toBe("GET,POST,PATCH,DELETE");
    expect(res.headers["access-control-allow-headers"]).toBe("Content-Type,X-Request-Id");
    expect(res.headers["access-control-max-age"]).toBe("600");
  });
});

// The only routes are GET health checks, so a request that passes the CSRF checks reaches the
// 404 handler. 404 therefore means "allowed through"; 403 or 415 means "blocked".
describe("CSRF protection on state-changing requests", () => {
  it("blocks a cross-origin POST", async () => {
    const res = await request(app).post("/api/v1/things").set("Origin", BLOCKED).send({ a: 1 });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: { code: "FORBIDDEN", message: "Cross-origin request blocked" },
    });
  });

  it.each(["PATCH", "DELETE"] as const)("blocks a cross-origin %s", async (method) => {
    const req =
      method === "PATCH" ? request(app).patch("/api/v1/x") : request(app).delete("/api/v1/x");
    const res = await req.set("Origin", BLOCKED);
    expect(res.status).toBe(403);
  });

  it("allows a same-origin POST", async () => {
    const res = await request(app)
      .post("/api/v1/things")
      .set("Host", "api.example.test")
      .set("Origin", "http://api.example.test")
      .send({ a: 1 });
    expect(res.status).toBe(404);
  });

  it("allows a POST from a configured origin", async () => {
    const res = await request(app).post("/api/v1/things").set("Origin", ALLOWED).send({ a: 1 });
    expect(res.status).toBe(404);
  });

  it("allows a POST without an Origin header (non-browser clients)", async () => {
    const res = await request(app).post("/api/v1/things").send({ a: 1 });
    expect(res.status).toBe(404);
  });

  it("never blocks a GET, whatever its origin", async () => {
    const res = await request(app).get("/api/health").set("Origin", BLOCKED);
    expect(res.status).toBe(200);
  });

  it.each([
    ["text/plain", "a=1"],
    ["application/x-www-form-urlencoded", "a=1"],
    ["multipart/form-data; boundary=x", "--x--"],
  ])("rejects a %s body with 415", async (type, body) => {
    const res = await request(app).post("/api/v1/things").set("Content-Type", type).send(body);
    expect(res.status).toBe(415);
    expect(res.body).toEqual({
      error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Request body must be application/json" },
    });
  });

  it("accepts a JSON body with a charset parameter", async () => {
    const res = await request(app)
      .post("/api/v1/things")
      .set("Content-Type", "application/json; charset=utf-8")
      .send(JSON.stringify({ a: 1 }));
    expect(res.status).toBe(404);
  });

  it("allows a DELETE without a body", async () => {
    const res = await request(app).delete("/api/v1/things/1");
    expect(res.status).toBe(404);
  });
});

describe("request parsing and headers", () => {
  it("returns 400 for malformed JSON", async () => {
    const res = await request(app)
      .post("/api/v1/things")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: "VALIDATION_ERROR", message: "Malformed JSON body" },
    });
  });

  it("returns 400 for a non-object JSON body (strict mode)", async () => {
    const res = await request(app)
      .post("/api/v1/things")
      .set("Content-Type", "application/json")
      .send('"just a string"');
    expect(res.status).toBe(400);
  });

  it("returns 413 for a body over 200 kB", async () => {
    const res = await request(app)
      .post("/api/v1/things")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ x: "a".repeat(201 * 1024) }));
    expect(res.status).toBe(413);
    expect(res.body).toMatchObject({ error: { code: "PAYLOAD_TOO_LARGE" } });
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const res = await request(app).get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: "NOT_FOUND", message: "Route GET /api/v1/nope not found" },
    });
  });

  it("sets security headers and Cache-Control: no-store on API responses", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toBeDefined();
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("assigns a request id, echoes a well-formed one and replaces a malformed one", async () => {
    const fresh = await request(app).get("/api/health");
    expect(fresh.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    const ok = await request(app).get("/api/health").set("X-Request-Id", "abc-123");
    expect(ok.headers["x-request-id"]).toBe("abc-123");
    const bad = await request(app).get("/api/health").set("X-Request-Id", "<script>");
    expect(bad.headers["x-request-id"]).not.toBe("<script>");
  });
});
