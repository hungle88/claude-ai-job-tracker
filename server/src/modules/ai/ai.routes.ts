import { Router } from "express";
import { env } from "../../config/env.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { createAiController } from "./ai.controller.js";
import { createAiService } from "./ai.service.js";
import type { AiService } from "./ai.service.js";
import { createAnthropicProvider } from "./anthropic.provider.js";

/** The AI service from the environment. Without ANTHROPIC_API_KEY there is no provider. */
export function createAiServiceFromEnv(): AiService {
  return createAiService({
    provider: env.ANTHROPIC_API_KEY
      ? createAnthropicProvider({
          apiKey: env.ANTHROPIC_API_KEY,
          model: env.ANTHROPIC_MODEL,
          timeoutMs: env.AI_TIMEOUT_MS,
        })
      : null,
    config: {
      maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS,
      dailyRequestLimit: env.AI_DAILY_REQUEST_LIMIT,
      maxInputChars: env.AI_MAX_INPUT_CHARS,
    },
  });
}

export function createAiRouter(service: AiService): Router {
  const controller = createAiController(service);
  const router = Router();
  router.use(requireAuth);
  router.get("/status", controller.status);
  router.post("/analyze-job", controller.analyzeJob);
  router.post("/cover-letter", controller.coverLetter);
  return router;
}
