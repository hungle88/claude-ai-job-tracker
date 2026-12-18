import { defineConfig } from "vitest/config";
import { assertTestDatabaseUrl } from "./src/lib/testDatabase.js";

// Database tests against the separate test database (`npm run test:db`).
// Locally the URL comes from .env.test; in CI from the environment.
try {
  process.loadEnvFile(".env.test");
} catch {
  // no .env.test: rely on the environment
}
const databaseUrl = assertTestDatabaseUrl(process.env.DATABASE_URL);

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/db/**/*.test.ts"],
    globalSetup: ["tests/db/globalSetup.ts"],
    // One shared database: run files one at a time so truncation can't race.
    fileParallelism: false,
    env: { NODE_ENV: "test", DATABASE_URL: databaseUrl },
  },
});
