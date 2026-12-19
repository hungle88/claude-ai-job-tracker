import type { Request, Response } from "express";
import { authUser } from "../../middleware/requireAuth.js";
import type { AiService } from "./ai.service.js";
import { coverLetterRequestSchema } from "./coverLetter.schemas.js";
import { generateCoverLetter } from "./coverLetter.service.js";
import { analyzeJobSchema } from "./jobAnalysis.schemas.js";
import { analyzeJob } from "./jobAnalysis.service.js";

/** Aborted if the client disconnects before the response is sent, so the AI call stops. */
function clientGone(res: Response): AbortSignal {
  const controller = new AbortController();
  res.on("close", () => {
    if (!res.writableFinished) controller.abort();
  });
  return controller.signal;
}

export function createAiController(service: AiService) {
  return {
    status: async (_req: Request, res: Response): Promise<void> => {
      res.json(await service.status(authUser(res).id));
    },

    analyzeJob: async (req: Request, res: Response): Promise<void> => {
      const input = analyzeJobSchema.parse(req.body);
      const analysis = await analyzeJob(service, authUser(res).id, input, clientGone(res));
      res.json({ analysis });
    },

    coverLetter: async (req: Request, res: Response): Promise<void> => {
      const input = coverLetterRequestSchema.parse(req.body);
      const coverLetter = await generateCoverLetter(
        service,
        authUser(res).id,
        input,
        clientGone(res),
      );
      res.json({ coverLetter });
    },
  };
}
