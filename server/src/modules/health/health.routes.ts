import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../lib/errors.js";

export const healthRouter = Router();

/** Liveness: the process is up. Never touches the database. */
healthRouter.get("/", (_req, res) => {
  res.json({ status: "ok" });
});

/** Readiness: the database answers a trivial query. */
healthRouter.get("/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (cause) {
    throw new AppError(503, "SERVICE_UNAVAILABLE", "Database unavailable", undefined, { cause });
  }
  res.json({ status: "ok", database: "ok" });
});
