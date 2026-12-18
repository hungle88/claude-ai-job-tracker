import request from "supertest";
import { describe, expect, it, vi } from "vitest";

// Any database access in these paths is a bug: input is rejected before Prisma is reached.
const unexpectedDb = () => {
  throw new Error("database must not be touched");
};
vi.mock("../src/lib/prisma.js", () => ({
  prisma: new Proxy({}, { get: unexpectedDb }),
}));

const { createApp } = await import("../src/app.js");
const app = createApp();

describe("auth input handling without a database", () => {
  it("GET /api/auth/me without a cookie returns 401 and clears any stale cookie", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: "UNAUTHORIZED", message: "Authentication required" },
    });
    expect(String(res.headers["set-cookie"])).toMatch(/^ct_session=; .*Expires=Thu, 01 Jan 1970/);
  });

  it("GET /api/auth/me with a malformed cookie returns 401 without a lookup", async () => {
    const res = await request(app).get("/api/auth/me").set("Cookie", "ct_session=../../etc");
    expect(res.status).toBe(401);
  });

  it("POST /api/auth/logout without a cookie returns 204", async () => {
    const res = await request(app).post("/api/auth/logout");
    expect(res.status).toBe(204);
  });

  it.each([
    ["/api/auth/register", { name: "A", email: "bad", password: "x" }],
    ["/api/auth/register", {}],
    ["/api/auth/login", { email: "a@example.com" }],
    ["/api/auth/login", { email: "a@example.com", password: "x".repeat(129) }],
  ])("POST %s rejects invalid input with 400", async (path, body) => {
    const res = await request(app).post(path).send(body);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
  });

  it("names each missing field in the error details", async () => {
    const res = await request(app).post("/api/auth/register").send({});
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: {
        details: {
          fieldErrors: {
            name: ["Name is required"],
            email: ["Email is required"],
            password: ["Password is required"],
          },
        },
      },
    });
  });

  it("rejects a form-encoded login with 415 (CSRF)", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .type("form")
      .send("email=a@example.com&password=x");
    expect(res.status).toBe(415);
  });

  it("rejects a cross-origin register with 403 (CSRF)", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .set("Origin", "https://evil.example.net")
      .send({ name: "A", email: "a@example.com", password: "long enough password" });
    expect(res.status).toBe(403);
  });
});
