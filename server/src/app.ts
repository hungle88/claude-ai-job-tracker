import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { requestId } from "./middleware/requestId.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { healthRouter } from "./modules/health/health.routes.js";

export function createApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  // Behind one reverse proxy in production, so req.ip reflects the client.
  app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);

  app.use(requestId);
  app.use(helmet());
  app.use(express.json({ limit: "200kb" }));

  // Unversioned: infrastructure checks must not change with the API version.
  app.use("/api/health", healthRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
