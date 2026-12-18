import request from "supertest";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/prisma.js", () => ({
  prisma: new Proxy(
    {},
    {
      get: () => {
        throw new Error("database must not be touched without a session");
      },
    },
  ),
}));

const { createApp } = await import("../src/app.js");
const app = createApp();
const ID = "cmabc1234567890abcdefghij";

describe("/api/jobs without a session", () => {
  it.each([
    ["GET", "/api/jobs"],
    ["GET", `/api/jobs/${ID}`],
    ["POST", "/api/jobs"],
    ["PATCH", `/api/jobs/${ID}`],
    ["DELETE", `/api/jobs/${ID}`],
  ])("%s %s returns 401 before touching the database", async (method, path) => {
    const req =
      method === "GET"
        ? request(app).get(path)
        : method === "POST"
          ? request(app).post(path).send({ company: "A", jobTitle: "B" })
          : method === "PATCH"
            ? request(app).patch(path).send({ status: "OFFER" })
            : request(app).delete(path);
    const res = await req;
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: "UNAUTHORIZED", message: "Authentication required" },
    });
  });
});
