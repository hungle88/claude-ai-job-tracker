import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";

afterAll(async () => {
  await prisma.$disconnect();
});

describe("GET /api/health/ready against the test database", () => {
  it("returns ok when the real database answers", async () => {
    const res = await request(createApp()).get("/api/health/ready");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", database: "ok" });
  });
});
