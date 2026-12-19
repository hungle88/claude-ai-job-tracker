import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { checkDatabase } from "./modules/health/health.service.js";

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info(`Claude AI Job Tracker API listening on port ${env.PORT}`);
});

// Report database reachability at startup, but keep serving: /api/health/ready reports 503 until
// the database answers, so an orchestrator can wait for it.
checkDatabase()
  .then(() => {
    logger.info("Database reachable");
  })
  .catch((err: unknown) => {
    logger.error({ err }, "Database unreachable at startup; /api/health/ready will report 503");
  });

let shuttingDown = false;
function shutdown(signal: string, exitCode = 0): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");
  const forceExit = setTimeout(() => {
    logger.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10_000);
  forceExit.unref();
  server.close(() => {
    prisma
      .$disconnect()
      .catch((err: unknown) => {
        logger.error({ err }, "Prisma disconnect failed");
      })
      .finally(() => process.exit(exitCode));
  });
}

process.on("SIGTERM", () => {
  shutdown("SIGTERM");
});
process.on("SIGINT", () => {
  shutdown("SIGINT");
});
process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled promise rejection");
});
process.on("uncaughtException", (err) => {
  // State is unknown after an uncaught exception: stop accepting work and exit non-zero.
  logger.fatal({ err }, "Uncaught exception");
  shutdown("uncaughtException", 1);
});
