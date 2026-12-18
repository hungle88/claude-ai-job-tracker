import type { Request, Response } from "express";
import { AppError } from "../../lib/errors.js";
import { checkDatabase } from "./health.service.js";

/** Liveness: the process is up. Never touches the database. */
export function getLiveness(_req: Request, res: Response): void {
  res.json({ status: "ok" });
}

/** Readiness: the database answers within the timeout. */
export async function getReadiness(_req: Request, res: Response): Promise<void> {
  try {
    await checkDatabase();
  } catch (cause) {
    throw new AppError(503, "SERVICE_UNAVAILABLE", "Database unavailable", undefined, { cause });
  }
  res.json({ status: "ok", database: "ok" });
}
