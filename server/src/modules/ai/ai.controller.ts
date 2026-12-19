import type { Request, Response } from "express";
import { authUser } from "../../middleware/requireAuth.js";
import type { AiService } from "./ai.service.js";

export function createAiController(service: AiService) {
  return {
    status: async (_req: Request, res: Response): Promise<void> => {
      res.json(await service.status(authUser(res).id));
    },
  };
}
