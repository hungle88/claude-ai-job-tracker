import { defineConfig } from "vitest/config";

// Unit and HTTP tests. No database: Prisma is mocked where needed.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    exclude: ["tests/db/**"],
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://test:test@localhost:5432/careertrack_test",
      CORS_ORIGINS: "https://app.example.com",
      // Never a real key in tests: AI calls go through a fake provider, never the paid API.
      ANTHROPIC_API_KEY: "",
      ANTHROPIC_AUTH_TOKEN: "",
    },
  },
});
