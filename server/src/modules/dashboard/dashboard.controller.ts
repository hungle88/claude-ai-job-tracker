import type { Request, Response } from "express";
import { authUser } from "../../middleware/requireAuth.js";
import { dashboardQuerySchema } from "./dashboard.schemas.js";
import * as dashboardService from "./dashboard.service.js";

export async function stats(req: Request, res: Response): Promise<void> {
  const { tz } = dashboardQuerySchema.parse(req.query);
  res.json(await dashboardService.getDashboard(authUser(res).id, new Date(), tz ?? "UTC"));
}
