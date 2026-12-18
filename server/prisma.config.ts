import { defineConfig } from "prisma/config";

// Prisma 7 does not load .env itself. `prisma generate` needs no database, so the
// URL may be absent there; migrate commands fail clearly when it is missing.
try {
  process.loadEnvFile();
} catch {
  // no .env file: rely on the real environment (CI, production)
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
