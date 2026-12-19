import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { AiProviderError } from "../../src/modules/ai/ai.provider.js";
import type { AiGenerateRequest, AiResult } from "../../src/modules/ai/ai.provider.js";
import {
  createAiService,
  STALE_PENDING_MS,
  UNTRUSTED_INPUT_RULE,
  WINDOW_MS,
} from "../../src/modules/ai/ai.service.js";
import { createUser, truncateAll } from "./helpers.js";

const NOW = new Date("2026-12-18T12:00:00Z");
const config = { maxOutputTokens: 2000, dailyRequestLimit: 3, maxInputChars: 10_000 };
const usage = { inputTokens: 300, outputTokens: 80 };

function fakeProvider(respond: (req: AiGenerateRequest) => AiResult | Promise<AiResult>) {
  const generate = vi.fn((req: AiGenerateRequest) => Promise.resolve(respond(req)));
  return { provider: { model: "claude-test", generate }, generate };
}
const answer = (text = "Done."): AiResult => ({
  outcome: "complete",
  text,
  model: "claude-test",
  usage,
});

function service(respond: Parameters<typeof fakeProvider>[0] = () => answer(), now = () => NOW) {
  const fake = fakeProvider(respond);
  return { ...fake, ai: createAiService({ provider: fake.provider, config, now }) };
}

const runFor = (ai: ReturnType<typeof createAiService>, userId: string, maxOutputTokens?: number) =>
  ai.run({
    userId,
    feature: "RESUME_ANALYSIS",
    system: "Review the resume.",
    inputs: [{ tag: "resume", label: "Resume", text: "Ten years of TypeScript." }],
    maxOutputTokens,
  });

const rows = (userId: string) =>
  prisma.aiRequest.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });

beforeEach(async () => {
  await truncateAll();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("a successful request", () => {
  it("sends delimited input with the data rule, and records the usage", async () => {
    const user = await createUser();
    const { ai, generate } = service();
    const result = await runFor(ai, user.id, 500);

    expect(generate).toHaveBeenCalledWith({
      system: `Review the resume.\n\n${UNTRUSTED_INPUT_RULE}`,
      input: "<resume>\nTen years of TypeScript.\n</resume>",
      maxOutputTokens: 500,
      signal: undefined,
    });
    expect(result).toEqual({
      requestId: expect.any(String) as unknown,
      text: "Done.",
      model: "claude-test",
      usage,
    });

    const [row] = await rows(user.id);
    expect(row).toMatchObject({
      id: result.requestId,
      feature: "RESUME_ANALYSIS",
      status: "SUCCEEDED",
      model: "claude-test",
      inputTokens: 300,
      outputTokens: 80,
      errorCode: null,
      createdAt: NOW,
      completedAt: NOW,
    });
  });

  it("never asks for more output tokens than configured", async () => {
    const user = await createUser();
    const { ai, generate } = service();
    await runFor(ai, user.id, 999_999);
    await runFor(ai, user.id);
    expect(generate.mock.calls.map(([req]) => req.maxOutputTokens)).toEqual([2000, 2000]);
  });

  it("records the model that actually answered", async () => {
    const user = await createUser();
    const { ai } = service(() => ({ ...answer(), model: "claude-opus-4-8" }));
    await runFor(ai, user.id);
    expect((await rows(user.id))[0]?.model).toBe("claude-opus-4-8");
  });
});

describe("the daily limit", () => {
  it("allows the limit, then refuses with when a request frees up", async () => {
    const user = await createUser();
    let clock = NOW.getTime();
    const { ai, generate } = service(
      () => answer(),
      () => new Date(clock),
    );
    for (let i = 0; i < 3; i++) {
      await runFor(ai, user.id);
      clock += 60_000;
    }
    await expect(runFor(ai, user.id)).rejects.toMatchObject({
      status: 429,
      code: "AI_QUOTA_EXCEEDED",
      details: { limit: 3, resetsAt: new Date(NOW.getTime() + WINDOW_MS).toISOString() },
    });
    expect(generate).toHaveBeenCalledTimes(3);
    expect(await rows(user.id)).toHaveLength(3); // the refused attempt leaves no record
  });

  it("counts a rolling 24 hours", async () => {
    const user = await createUser();
    const old = new Date(NOW.getTime() - WINDOW_MS - 1000);
    const recent = new Date(NOW.getTime() - WINDOW_MS + 60_000);
    await prisma.aiRequest.createMany({
      data: [old, old, recent, recent].map((createdAt) => ({
        userId: user.id,
        feature: "COVER_LETTER" as const,
        model: "m",
        status: "SUCCEEDED" as const,
        createdAt,
        completedAt: createdAt,
        inputTokens: 1,
        outputTokens: 1,
      })),
    });
    const { ai } = service();
    await runFor(ai, user.id); // 2 recent + this one = 3
    await expect(runFor(ai, user.id)).rejects.toMatchObject({ code: "AI_QUOTA_EXCEEDED" });
  });

  it("does not count failures that never reached the model, but counts ones that did", async () => {
    const user = await createUser();
    let reply: () => AiResult = () => {
      throw new AiProviderError("timeout");
    };
    const { ai } = service(() => reply());
    for (let i = 0; i < 5; i++) {
      await expect(runFor(ai, user.id)).rejects.toMatchObject({ code: "AI_TIMEOUT" });
    }
    expect((await ai.status(user.id)).used).toBe(0);

    reply = () => ({ outcome: "incomplete", text: "", model: "claude-test", usage });
    await expect(runFor(ai, user.id)).rejects.toMatchObject({ status: 502, code: "AI_INCOMPLETE" });
    reply = () => ({ outcome: "refused", text: "", model: "claude-test", usage });
    await expect(runFor(ai, user.id)).rejects.toMatchObject({ status: 422, code: "AI_REFUSED" });
    expect((await ai.status(user.id)).used).toBe(2);
  });

  it("counts a running request, but not one interrupted by a restart", async () => {
    const user = await createUser();
    const pending = (ageMs: number) => ({
      userId: user.id,
      feature: "COVER_LETTER" as const,
      model: "m",
      createdAt: new Date(NOW.getTime() - ageMs),
    });
    await prisma.aiRequest.createMany({
      data: [pending(60_000), pending(STALE_PENDING_MS + 1000), pending(STALE_PENDING_MS + 60_000)],
    });
    const { ai } = service();
    expect((await ai.status(user.id)).used).toBe(1); // only the one-minute-old request
    await runFor(ai, user.id);
    await runFor(ai, user.id); // 1 running + 2 = the limit of 3
    await expect(runFor(ai, user.id)).rejects.toMatchObject({ code: "AI_QUOTA_EXCEEDED" });
  });

  it("is per user", async () => {
    const alice = await createUser();
    const bob = await createUser();
    const { ai } = service();
    for (let i = 0; i < 3; i++) await runFor(ai, alice.id);
    await expect(runFor(ai, alice.id)).rejects.toMatchObject({ code: "AI_QUOTA_EXCEEDED" });
    await expect(runFor(ai, bob.id)).resolves.toMatchObject({ text: "Done." });
  });

  it("never admits more than the limit when two servers race for the last request", async () => {
    const user = await createUser();
    const { ai: first } = service();
    for (let i = 0; i < 2; i++) await runFor(first, user.id);
    // Two service instances stand for two server processes: the in-memory guard can't help.
    const { ai: a } = service();
    const { ai: b } = service();
    const results = await Promise.allSettled([runFor(a, user.id), runFor(b, user.id)]);
    expect(results.filter((r) => r.status === "fulfilled").length).toBeLessThanOrEqual(1);
    expect((await rows(user.id)).length).toBeLessThanOrEqual(3);
  });
});

describe("outcomes and errors", () => {
  it("records a refusal with its usage", async () => {
    const user = await createUser();
    const { ai } = service(() => ({ outcome: "refused", text: "", model: "claude-test", usage }));
    await expect(runFor(ai, user.id)).rejects.toMatchObject({
      status: 422,
      code: "AI_REFUSED",
      message: "The AI declined this request.",
    });
    expect((await rows(user.id))[0]).toMatchObject({
      status: "REFUSED",
      errorCode: "AI_REFUSED",
      inputTokens: 300,
      outputTokens: 80,
    });
  });

  it.each([
    ["timeout", 504, "AI_TIMEOUT"],
    ["rate_limited", 503, "AI_UNAVAILABLE"],
    ["overloaded", 503, "AI_UNAVAILABLE"],
    ["unavailable", 503, "AI_UNAVAILABLE"],
    ["misconfigured", 502, "AI_ERROR"],
    ["bad_request", 502, "AI_ERROR"],
  ] as const)("maps a provider %s to %i %s and records the failure", async (kind, status, code) => {
    const user = await createUser();
    const { ai } = service(() => {
      throw new AiProviderError(kind, { status: 500, type: "x", requestId: "req_1" });
    });
    const error: unknown = await runFor(ai, user.id).catch((e: unknown) => e);
    expect(error).toMatchObject({ status, code });
    expect(JSON.stringify(error)).not.toContain("req_1");
    expect((await rows(user.id))[0]).toMatchObject({
      status: "FAILED",
      errorCode: code,
      inputTokens: null,
      completedAt: NOW,
    });
  });

  it("records an unexpected error and rethrows it", async () => {
    const user = await createUser();
    const bug = new TypeError("bug");
    const { ai } = service(() => {
      throw bug;
    });
    await expect(runFor(ai, user.id)).rejects.toBe(bug);
    expect((await rows(user.id))[0]).toMatchObject({
      status: "FAILED",
      errorCode: "INTERNAL_ERROR",
    });
  });

  it("runs one request at a time per user", async () => {
    const user = await createUser();
    let started = false;
    let release: () => void = () => undefined;
    // The first call waits until released; later calls answer at once.
    const { ai } = service(() =>
      started
        ? answer()
        : new Promise<AiResult>((resolve) => {
            started = true;
            release = () => {
              resolve(answer());
            };
          }),
    );
    const first = runFor(ai, user.id);
    await vi.waitFor(() => {
      expect(started).toBe(true);
    });
    await expect(runFor(ai, user.id)).rejects.toMatchObject({ status: 429, code: "AI_BUSY" });
    release();
    await first;
    await expect(runFor(ai, user.id)).resolves.toMatchObject({ text: "Done." }); // free again
    expect(await rows(user.id)).toHaveLength(2);
  });

  it("deletes a user's AI records with the user", async () => {
    const user = await createUser();
    const { ai } = service();
    await runFor(ai, user.id);
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.aiRequest.count()).toBe(0);
  });
});

describe("GET /api/ai/status", () => {
  async function signUp(app: ReturnType<typeof createApp>, email: string) {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test", email, password: "correct horse battery staple" })
      .expect(201);
    const raw = res.headers["set-cookie"] as unknown;
    const header = (Array.isArray(raw) ? (raw as string[]) : []).find((h) =>
      h.startsWith("ct_session="),
    );
    return {
      cookie: header?.split(";")[0] ?? "",
      id: (res.body as { user: { id: string } }).user.id,
    };
  }

  it("reports availability and the user's usage", async () => {
    const { ai } = service(
      () => answer(),
      () => new Date(),
    );
    const app = createApp({ aiService: ai });
    const alice = await signUp(app, "alice@example.com");
    const before = await request(app).get("/api/ai/status").set("Cookie", alice.cookie).expect(200);
    expect(before.body).toEqual({
      available: true,
      limit: 3,
      used: 0,
      remaining: 3,
      resetsAt: null,
    });

    for (let i = 0; i < 3; i++) await runFor(ai, alice.id);
    const after = await request(app).get("/api/ai/status").set("Cookie", alice.cookie).expect(200);
    expect(after.body).toMatchObject({ available: true, used: 3, remaining: 0 });
    expect(typeof (after.body as { resetsAt: unknown }).resetsAt).toBe("string");
  });

  it("says AI is unavailable without a key", async () => {
    const app = createApp(); // built from the test environment, where the key is always empty
    const bob = await signUp(app, "bob@example.com");
    const res = await request(app).get("/api/ai/status").set("Cookie", bob.cookie).expect(200);
    expect(res.body).toEqual({
      available: false,
      limit: 20,
      used: 0,
      remaining: 20,
      resetsAt: null,
    });
  });
});
