import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRaw = vi.fn();
vi.mock("../src/lib/prisma.js", () => ({ prisma: { $queryRaw: queryRaw } }));

const { createApp } = await import("../src/app.js");
const { checkDatabase } = await import("../src/modules/health/health.service.js");
const app = createApp();

beforeEach(() => {
  queryRaw.mockReset();
});

describe("GET /api/health", () => {
  it("returns ok without touching the database", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(queryRaw).not.toHaveBeenCalled();
  });
});

describe("GET /api/health/ready", () => {
  it("returns ok when the database answers", async () => {
    queryRaw.mockResolvedValue([{ "?column?": 1 }]);
    const res = await request(app).get("/api/health/ready");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "ok" });
  });

  it("returns 503 without leaking the database error", async () => {
    queryRaw.mockRejectedValue(new Error("connect ECONNREFUSED 127.0.0.1:5432"));
    const res = await request(app).get("/api/health/ready");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: { code: "SERVICE_UNAVAILABLE", message: "Database unavailable" },
    });
  });
});

describe("checkDatabase", () => {
  it("rejects when the database does not answer within the timeout", async () => {
    queryRaw.mockReturnValue(new Promise(() => undefined));
    await expect(checkDatabase(20)).rejects.toThrow(/did not answer within 20 ms/);
  });
});
