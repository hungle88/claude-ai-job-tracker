import { describe, expect, it } from "vitest";
import { parseEnv } from "../src/config/env.js";

const base = { DATABASE_URL: "postgresql://u:p@localhost:5432/db" };

describe("parseEnv", () => {
  it("applies defaults", () => {
    const env = parseEnv(base);
    expect(env).toMatchObject({
      NODE_ENV: "development",
      PORT: 4000,
      CORS_ORIGINS: [],
      LOG_LEVEL: "info",
    });
  });

  it("parses a comma-separated origin list", () => {
    const env = parseEnv({
      ...base,
      CORS_ORIGINS: "http://localhost:5173, https://app.example.com",
    });
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:5173", "https://app.example.com"]);
  });

  it("rejects a missing DATABASE_URL", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/);
  });

  it("rejects a non-postgres DATABASE_URL", () => {
    expect(() => parseEnv({ DATABASE_URL: "mysql://x" })).toThrow(/postgres/);
  });

  it("rejects an invalid origin and an out-of-range port", () => {
    expect(() => parseEnv({ ...base, CORS_ORIGINS: "not-a-url" })).toThrow(/CORS_ORIGINS/);
    expect(() => parseEnv({ ...base, PORT: "70000" })).toThrow(/PORT/);
  });
});
