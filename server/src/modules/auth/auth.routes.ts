import { Router } from "express";
import { loginRateLimit, registerRateLimit } from "../../middleware/rateLimit.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import * as controller from "./auth.controller.js";

/** A factory so each app instance (and each test) gets its own rate-limit counters. */
export function createAuthRouter(): Router {
  const router = Router();
  router.post("/register", registerRateLimit(), controller.register);
  router.post("/login", loginRateLimit(), controller.login);
  router.post("/logout", controller.logout);
  router.get("/me", requireAuth, controller.me);
  return router;
}
