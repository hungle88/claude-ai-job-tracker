import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { parseEnv } from "../src/config/env.js";
import { createAiService } from "../src/modules/ai/ai.service.js";

vi.mock("../src/lib/prisma.js", () => ({
  prisma: new Proxy(
    {},
    {
      get: () => {
        throw new Error("database must not be touched");
      },
    },
  ),
}));

const { createApp } = await import("../src/app.js");

const config = { maxOutputTokens: 4096, dailyRequestLimit: 20, maxInputChars: 100 };
const neverCalled = {
  model: "claude-test",
  generate: vi.fn(() => Promise.reject(new Error("must not be called"))),
};
const run = (service: ReturnType<typeof createAiService>, texts: string[]) =>
  service.run({
    userId: "cmuser000000000000000000001",
    feature: "COVER_LETTER",
    system: "Write.",
    inputs: texts.map((text, i) => ({
      tag: i === 0 ? "resume" : "job_description",
      label: i === 0 ? "Resume" : "Job description",
      text,
    })),
  });

describe("AI configuration", () => {
  const base = { DATABASE_URL: "postgresql://u:p@localhost:5432/db" };

  it("is off without a key, with safe defaults", () => {
    expect(parseEnv(base)).toMatchObject({
      ANTHROPIC_API_KEY: null,
      ANTHROPIC_MODEL: "claude-opus-5-5",
      AI_MAX_OUTPUT_TOKENS: 8000,
      AI_TIMEOUT_MS: 120_000,
      AI_DAILY_REQUEST_LIMIT: 20,
      AI_MAX_INPUT_CHARS: 50_000,
    });
  });

  it("treats empty values as unset", () => {
    const env = parseEnv({
      ...base,
      ANTHROPIC_API_KEY: "  ",
      ANTHROPIC_MODEL: "",
      AI_TIMEOUT_MS: "",
    });
    expect(env.ANTHROPIC_API_KEY).toBeNull();
    expect(env.ANTHROPIC_MODEL).toBe("claude-opus-5-5");
    expect(env.AI_TIMEOUT_MS).toBe(120_000);
  });

  it("reads a key and settings", () => {
    const env = parseEnv({
      ...base,
      ANTHROPIC_API_KEY: "sk-ant-example",
      ANTHROPIC_MODEL: "claude-sonnet-5-5",
      AI_DAILY_REQUEST_LIMIT: "5",
    });
    expect(env).toMatchObject({
      ANTHROPIC_API_KEY: "sk-ant-example",
      ANTHROPIC_MODEL: "claude-sonnet-5-5",
      AI_DAILY_REQUEST_LIMIT: 5,
    });
  });

  it.each([
    ["ANTHROPIC_MODEL", "gpt-4"],
    ["ANTHROPIC_MODEL", "claude opus"],
    ["AI_MAX_OUTPUT_TOKENS", "100"],
    ["AI_MAX_OUTPUT_TOKENS", "20001"],
    ["AI_TIMEOUT_MS", "1000"],
    ["AI_TIMEOUT_MS", "120001"],
    ["AI_DAILY_REQUEST_LIMIT", "0"],
    ["AI_MAX_INPUT_CHARS", "abc"],
  ])("rejects %s=%s", (key, value) => {
    expect(() => parseEnv({ ...base, [key]: value })).toThrow(new RegExp(key));
  });

  it("never puts the key in its error messages", () => {
    expect(() =>
      parseEnv({ ...base, ANTHROPIC_API_KEY: "sk-ant-secret-value", AI_TIMEOUT_MS: "1" }),
    ).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("secret") as unknown }),
    );
  });
});

describe("AI service before the database", () => {
  it("reports unavailable without a provider, never touching the database", async () => {
    const service = createAiService({ provider: null, config });
    await expect(run(service, ["text"])).rejects.toMatchObject({
      status: 503,
      code: "AI_UNAVAILABLE",
    });
  });

  it("rejects input over the limit with sizes, before recording anything", async () => {
    const service = createAiService({ provider: neverCalled, config });
    await expect(run(service, ["x".repeat(101)])).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Resume is 101 characters; the limit is 100. Shorten it and try again.",
    });
    await expect(run(service, ["x".repeat(60), "y".repeat(60)])).rejects.toMatchObject({
      status: 400,
      message:
        "Resume and Job description are together 120 characters; the limit is 100. Shorten it and try again.",
    });
    expect(neverCalled.generate).not.toHaveBeenCalled();
  });

  it("refuses a tag that could break the delimiters", async () => {
    const service = createAiService({ provider: neverCalled, config });
    await expect(
      service.run({
        userId: "u",
        feature: "COVER_LETTER",
        system: "s",
        inputs: [{ tag: "resume><system", label: "Resume", text: "x" }],
      }),
    ).rejects.toThrow(/Invalid AI input tag/);
  });
});

describe("GET /api/ai/status without a session", () => {
  it("returns 401 before touching the database", async () => {
    const res = await request(createApp()).get("/api/ai/status");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: "UNAUTHORIZED", message: "Authentication required" },
    });
  });
});
