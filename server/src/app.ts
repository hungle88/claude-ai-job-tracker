import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestId } from "./middleware/requestId.js";
import { corsMiddleware, csrfProtection, noStore } from "./middleware/security.js";
import { healthRouter } from "./modules/health/health.routes.js";

/** Builds the Express app without listening, so tests can drive it with Supertest. */
export function createApp(): express.Express {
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

  // Unversioned: infrastructure checks must not change with the API version.
  app.use("/api/health", healthRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
