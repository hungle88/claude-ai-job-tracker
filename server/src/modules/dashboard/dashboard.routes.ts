import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import * as controller from "./dashboard.controller.js";

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);
dashboardRouter.get("/stats", controller.stats);
