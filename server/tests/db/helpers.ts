import { prisma } from "../../src/lib/prisma.js";
import { assertTestDatabaseUrl } from "../../src/lib/testDatabase.js";

/** Empties every table in the test database. Refuses to run on any database not named *_test. */
export async function truncateAll(): Promise<void> {
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "AiRequest", "Session", "JobApplication", "User" RESTART IDENTITY CASCADE',
  );
}

let counter = 0;
export function createUser(overrides: { email?: string; name?: string } = {}) {
  counter += 1;
  return prisma.user.create({
    data: {
      name: overrides.name ?? `Test User ${counter}`,
      email: overrides.email ?? `user${counter}@example.com`,
      passwordHash: "not-a-real-hash",
    },
  });
}

/** Asserts the promise fails with a database error that names the given constraint. */
export async function expectConstraintViolation(
  promise: Promise<unknown>,
  constraint: string,
): Promise<void> {
  let error: unknown;
  try {
    await promise;
  } catch (e) {
    error = e;
  }
  if (error === undefined)
    throw new Error(`Expected a violation of ${constraint}, but it succeeded`);
  const text =
    error instanceof Error ? `${error.message} ${JSON.stringify(error)}` : JSON.stringify(error);
  if (!text.includes(constraint)) {
    throw new Error(`Expected a violation of ${constraint}, got: ${text}`);
  }
}
