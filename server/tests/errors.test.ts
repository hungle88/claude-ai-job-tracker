import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { Prisma } from "../src/generated/prisma/client.js";
import { AppError } from "../src/lib/errors.js";
import { errorHandler } from "../src/middleware/errorHandler.js";

/** A minimal app whose only route throws the given error, handled by the real errorHandler. */
function appThrowing(error: unknown) {
  const app = express();
  app.get("/boom", () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

const known = (code: string) =>
  new Prisma.PrismaClientKnownRequestError(`secret database detail for ${code}`, {
    code,
    clientVersion: "test",
  });

describe("errorHandler", () => {
  it("serialises an AppError with details", async () => {
    const res = await request(
      appThrowing(new AppError(409, "CONFLICT", "Email taken", { field: "email" })),
    ).get("/boom");
    expect(res.status).toBe(409);
    expect(res.body).toEqual({
      error: { code: "CONFLICT", message: "Email taken", details: { field: "email" } },
    });
  });

  it("turns a ZodError into a 400 with field details", async () => {
    const parsed = z.object({ email: z.email() }).safeParse({ email: "nope" });
    const res = await request(appThrowing(parsed.error)).get("/boom");
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: { code: "VALIDATION_ERROR", message: "Invalid request" },
    });
    expect(res.body).toHaveProperty("error.details.fieldErrors.email");
  });

  it.each([
    ["P2002", 409, "CONFLICT"],
    ["P2003", 409, "CONFLICT"],
    ["P2025", 404, "NOT_FOUND"],
    ["P1001", 503, "SERVICE_UNAVAILABLE"],
    ["P2024", 503, "SERVICE_UNAVAILABLE"],
    ["ECONNREFUSED", 503, "SERVICE_UNAVAILABLE"],
  ])("maps Prisma error %s to %i %s without leaking the message", async (code, status, apiCode) => {
    const res = await request(appThrowing(known(code))).get("/boom");
    expect(res.status).toBe(status);
    expect(res.body).toMatchObject({ error: { code: apiCode } });
    expect(JSON.stringify(res.body)).not.toContain("secret database detail");
  });

  it("maps a Prisma initialization error to 503", async () => {
    const err = new Prisma.PrismaClientInitializationError("secret init detail", "test");
    const res = await request(appThrowing(err)).get("/boom");
    expect(res.status).toBe(503);
    expect(JSON.stringify(res.body)).not.toContain("secret init detail");
  });

  it.each([
    [
      "an AggregateError from an interactive transaction",
      Object.assign(new AggregateError([new Error("connect ECONNREFUSED ::1:5432")], ""), {
        code: "ECONNREFUSED",
      }),
    ],
    [
      "a plain socket timeout",
      Object.assign(new Error("secret socket detail"), { code: "ETIMEDOUT" }),
    ],
    ["pg-pool's connect timeout", new Error("timeout exceeded when trying to connect")],
  ])("maps %s to 503 without leaking details", async (_label, err) => {
    const res = await request(appThrowing(err)).get("/boom");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      error: { code: "SERVICE_UNAVAILABLE", message: "Service temporarily unavailable" },
    });
  });

  it("does not treat an ordinary error with an unrelated code as a network error", async () => {
    const err = Object.assign(new Error("x"), { code: "ERR_SOMETHING_ELSE" });
    const res = await request(appThrowing(err)).get("/boom");
    expect(res.status).toBe(500);
  });

  it("hides unmapped Prisma errors and unknown errors behind a generic 500", async () => {
    for (const err of [known("P2000"), new Error("secret internal detail")]) {
      const res = await request(appThrowing(err)).get("/boom");
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        error: { code: "INTERNAL_ERROR", message: "Internal server error" },
      });
    }
  });
});
