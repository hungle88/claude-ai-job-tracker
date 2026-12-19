import { hash, verify, type Options } from "@node-rs/argon2";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";
import { computeExpiry, generateSessionToken, hashSessionToken, needsTouch } from "./session.js";

// OWASP Password Storage Cheat Sheet minimum for argon2id (the library's default algorithm).
const ARGON2_OPTIONS: Options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/** The only user fields that ever leave the server. Never add passwordHash here. */
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} as const satisfies Prisma.UserSelect;

export type PublicUser = Prisma.UserGetPayload<{ select: typeof publicUserSelect }>;

export interface ClientMeta {
  userAgent?: string | undefined;
  ip?: string | undefined;
}

export interface IssuedSession {
  user: PublicUser;
  token: string;
  expiresAt: Date;
}

// Verified against when the email is unknown, so both failure paths cost the same time.
const dummyHashPromise = hash("claude-ai-job-tracker-timing-equaliser", ARGON2_OPTIONS);

const INVALID_CREDENTIALS = () => new AppError(401, "UNAUTHORIZED", "Invalid email or password");

async function createSession(
  tx: Prisma.TransactionClient,
  userId: string,
  meta: ClientMeta,
  now: Date,
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateSessionToken();
  const expiresAt = computeExpiry(now, now);
  await tx.session.create({
    data: {
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt,
      createdAt: now,
      lastUsedAt: now,
      userAgent: meta.userAgent?.slice(0, 512) ?? null,
      ip: meta.ip?.slice(0, 45) ?? null,
    },
  });
  return { token, expiresAt };
}

export async function register(input: RegisterInput, meta: ClientMeta): Promise<IssuedSession> {
  const passwordHash = await hash(input.password, ARGON2_OPTIONS);
  const now = new Date();
  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name: input.name, email: input.email, passwordHash },
        select: publicUserSelect,
      });
      const session = await createSession(tx, user.id, meta, now);
      return { user, ...session };
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "CONFLICT", "An account with this email already exists", {
        fieldErrors: { email: ["An account with this email already exists"] },
      });
    }
    throw err;
  }
}

/**
 * Verifies credentials and issues a brand-new session. The session the request arrived with (if
 * any) is deleted, so a token planted before login can never become authenticated.
 */
export async function login(
  input: LoginInput,
  meta: ClientMeta,
  previousToken: string | undefined,
): Promise<IssuedSession> {
  const found = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...publicUserSelect, passwordHash: true },
  });

  if (!found) {
    await verify(await dummyHashPromise, input.password);
    throw INVALID_CREDENTIALS();
  }
  if (!(await verify(found.passwordHash, input.password))) throw INVALID_CREDENTIALS();

  const { passwordHash: _omit, ...user } = found;
  const now = new Date();
  return prisma.$transaction(async (tx) => {
    if (previousToken) {
      await tx.session.deleteMany({ where: { tokenHash: hashSessionToken(previousToken) } });
    }
    await tx.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: now } } });
    const session = await createSession(tx, user.id, meta, now);
    return { user, ...session };
  });
}

export async function logout(token: string | undefined): Promise<void> {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
}

export type AuthenticationResult =
  | { status: "valid"; user: PublicUser; sessionId: string; expiresAt: Date; refreshed: boolean }
  | { status: "invalid" };

/** Resolves a session token to its user. Expired sessions are deleted and reported invalid. */
export async function authenticate(token: string, now = new Date()): Promise<AuthenticationResult> {
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    select: {
      id: true,
      createdAt: true,
      lastUsedAt: true,
      expiresAt: true,
      user: { select: publicUserSelect },
    },
  });
  if (!session) return { status: "invalid" };

  if (session.expiresAt <= now) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return { status: "invalid" };
  }

  if (!needsTouch(session.lastUsedAt, now)) {
    return {
      status: "valid",
      user: session.user,
      sessionId: session.id,
      expiresAt: session.expiresAt,
      refreshed: false,
    };
  }

  const expiresAt = computeExpiry(session.createdAt, now);
  await prisma.session.update({
    where: { id: session.id },
    data: { lastUsedAt: now, expiresAt },
  });
  return { status: "valid", user: session.user, sessionId: session.id, expiresAt, refreshed: true };
}
