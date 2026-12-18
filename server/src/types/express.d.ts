import type { PublicUser } from "../modules/auth/auth.service.js";

declare module "express-serve-static-core" {
  interface Locals {
    /** Set by requireAuth for authenticated requests. */
    auth?: { user: PublicUser; sessionId: string };
    requestId?: string;
  }
}
