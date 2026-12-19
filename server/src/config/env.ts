import { z } from "zod";

/** An empty value (`KEY=` in .env) means "use the default". */
function unsetIfEmpty<T extends z.ZodType>(schema: T) {
  return z.preprocess((v) => (v === "" ? undefined : v), schema);
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .refine((v) => /^postgres(ql)?:\/\//.test(v), "DATABASE_URL must be a postgres:// URL"),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url())),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),

  // AI (server-only). Without a key, AI features report themselves unavailable.
  ANTHROPIC_API_KEY: z
    .string()
    .trim()
    .default("")
    .transform((v) => (v === "" ? null : v)),
  ANTHROPIC_MODEL: unsetIfEmpty(
    z
      .string()
      .regex(
        /^claude-[a-z0-9.-]+$/,
        "ANTHROPIC_MODEL must be a Claude model id such as claude-opus-5-5",
      )
      .default("claude-opus-5-5"),
  ),
  /** The most output tokens any AI request may use (thinking included). */
  AI_MAX_OUTPUT_TOKENS: unsetIfEmpty(z.coerce.number().int().min(256).max(20_000).default(8000)),
  /**
   * The whole AI call, retry included. At most 120 s: the browser waits 135 s for an AI
   * response, so the server always answers first.
   */
  AI_TIMEOUT_MS: unsetIfEmpty(z.coerce.number().int().min(5_000).max(120_000).default(120_000)),
  /** AI requests each user may make in any 24 hours. */
  AI_DAILY_REQUEST_LIMIT: unsetIfEmpty(z.coerce.number().int().min(1).max(1_000).default(20)),
  /** Characters of user text (all inputs of one request together). */
  AI_MAX_INPUT_CHARS: unsetIfEmpty(z.coerce.number().int().min(1_000).max(200_000).default(50_000)),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return result.data;
}

export const env: Env = parseEnv(process.env);
