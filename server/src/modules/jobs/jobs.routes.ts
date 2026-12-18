import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import * as controller from "./jobs.controller.js";

export const jobsRouter = Router();

jobsRouter.use(requireAuth);
jobsRouter.get("/", controller.list);
jobsRouter.post("/", controller.create);
jobsRouter.get("/:id", controller.get);
jobsRouter.patch("/:id", controller.update);
jobsRouter.delete("/:id", controller.remove);
