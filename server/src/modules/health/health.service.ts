import { prisma } from "../../lib/prisma.js";

const READINESS_TIMEOUT_MS = 2_000;

/** Resolves when the database answers `SELECT 1` within the timeout; rejects otherwise. */
export async function checkDatabase(timeoutMs = READINESS_TIMEOUT_MS): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Database did not answer within ${timeoutMs} ms`));
    }, timeoutMs);
  });
  try {
    await Promise.race([prisma.$queryRaw`SELECT 1`, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
