import { execFileSync } from "node:child_process";
import { assertTestDatabaseUrl } from "../../src/lib/testDatabase.js";

/** Applies pending migrations to the test database. Never resets it. */
export default function setup(): void {
  const url = assertTestDatabaseUrl(process.env.DATABASE_URL);
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
  });
}
