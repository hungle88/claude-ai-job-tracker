import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestId } from "./middleware/requestId.js";
import { corsMiddleware, csrfProtection, noStore } from "./middleware/security.js";
import { createAiRouter, createAiServiceFromEnv } from "./modules/ai/ai.routes.js";
import type { AiService } from "./modules/ai/ai.service.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { jobsRouter } from "./modules/jobs/jobs.routes.js";

/** Builds the Express app without listening, so tests can drive it with Supertest. */
export interface AppOptions {
  /** Tests pass a service with a fake provider; otherwise it is built from the environment. */
  aiService?: AiService;
}

export function createApp(options: AppOptions = {}): express.Express {
  const app = express();

  app.disable("x-powered-by");
  // Behind one reverse proxy in production, so req.ip and req.protocol reflect the client.
  app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);

  app.use(requestId);
  app.use(helmet());
  app.use(corsMiddleware(env.CORS_ORIGINS));
  app.use("/api", noStore);
  app.use(csrfProtection(env.CORS_ORIGINS));
  app.use(express.json({ limit: "200kb", strict: true }));

  app.use("/api/health", healthRouter);
  app.use("/api/auth", createAuthRouter());
  app.use("/api/jobs", jobsRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/ai", createAiRouter(options.aiService ?? createAiServiceFromEnv()));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
