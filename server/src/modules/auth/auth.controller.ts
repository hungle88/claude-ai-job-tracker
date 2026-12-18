import type { Request, Response } from "express";
import { authUser } from "../../middleware/requireAuth.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import * as authService from "./auth.service.js";
import { clearSessionCookie, getSessionToken, setSessionCookie } from "./cookies.js";

function clientMeta(req: Request): authService.ClientMeta {
  return { userAgent: req.get("user-agent"), ip: req.ip };
}

export async function register(req: Request, res: Response): Promise<void> {
  const input = registerSchema.parse(req.body);
  const { user, token, expiresAt } = await authService.register(input, clientMeta(req));
  setSessionCookie(res, token, expiresAt);
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = loginSchema.parse(req.body);
  const { user, token, expiresAt } = await authService.login(
    input,
    clientMeta(req),
    getSessionToken(req),
  );
  setSessionCookie(res, token, expiresAt);
  res.json({ user });
}

export async function logout(req: Request, res: Response): Promise<void> {
  await authService.logout(getSessionToken(req));
  clearSessionCookie(res);
  res.status(204).end();
}

export function me(_req: Request, res: Response): void {
  res.json({ user: authUser(res) });
}
