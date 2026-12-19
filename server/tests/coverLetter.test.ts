import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { describe, expect, it } from "vitest";
import {
  coverLetterRequestSchema,
  coverLetterSchema,
  type CoverLetterReply,
} from "../src/modules/ai/coverLetter.schemas.js";
import {
  COVER_LETTER_SYSTEM_PROMPT,
  unverifiedClaims,
} from "../src/modules/ai/coverLetter.service.js";

const doc = (n: number) => "x".repeat(n);
const valid = {
  resumeText: doc(50),
  companyName: "Acme Robotics",
  jobTitle: "Backend Engineer",
  jobDescription: doc(50),
};

describe("cover letter request", () => {
  it("accepts and trims the fields", () => {
    expect(coverLetterRequestSchema.parse({ ...valid, companyName: "  Acme Robotics  " })).toEqual(
      valid,
    );
  });

  it.each([
    ["a missing company", { ...valid, companyName: undefined }],
    ["a blank job title", { ...valid, jobTitle: "   " }],
    ["a company name over 200 characters", { ...valid, companyName: doc(201) }],
    ["a short resume", { ...valid, resumeText: doc(49) }],
    ["a job description over the limit", { ...valid, jobDescription: doc(50_001) }],
    ["an unknown key", { ...valid, tone: "casual" }],
  ])("rejects %s", (_, body) => {
    expect(coverLetterRequestSchema.safeParse(body).success).toBe(false);
  });
});

const letter = `Dear Hiring Team,\n\n${doc(400)}\n\nSincerely,`;

describe("cover letter reply", () => {
  it("accepts a letter with claims", () => {
    const reply = { letter, claims: [{ claim: "Built an API", evidence: "Built an API" }] };
    expect(coverLetterSchema.parse(reply)).toEqual(reply);
  });

  it.each([
    ["a short letter", { letter: "Hi.", claims: [] }],
    ["a letter over 4,000 characters", { letter: doc(4001), claims: [] }],
    ["missing claims", { letter }],
    ["a claim without evidence", { letter, claims: [{ claim: "Led a team" }] }],
  ])("rejects %s", (_, reply) => {
    expect(coverLetterSchema.safeParse(reply).success).toBe(false);
  });

  it("converts to a strict JSON schema for structured outputs", () => {
    expect(betaZodOutputFormat(coverLetterSchema).schema).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["letter", "claims"],
    });
  });
});

describe("claim check", () => {
  it("lists the claims whose quote isn't in the resume", () => {
    const resume = "Built a payments API in TypeScript. Led a team of 4 engineers.";
    const reply: CoverLetterReply = {
      letter,
      claims: [
        { claim: "You built a payments API", evidence: "Built a payments API in TypeScript" },
        { claim: "You led four engineers", evidence: "led a team of 4 engineers" },
        { claim: "You know Kubernetes", evidence: "Ran Kubernetes clusters" },
      ],
    };
    expect(unverifiedClaims(reply, resume)).toEqual(["You know Kubernetes"]);
  });
});

describe("cover letter instructions", () => {
  it("forbid invented history and placeholders, and ask for a concise letter", () => {
    expect(COVER_LETTER_SYSTEM_PROMPT).toMatch(/never invent or embellish employers/);
    expect(COVER_LETTER_SYSTEM_PROMPT).toMatch(/no placeholders/);
    expect(COVER_LETTER_SYSTEM_PROMPT).toMatch(/250 to 350 words/);
    expect(COVER_LETTER_SYSTEM_PROMPT).toMatch(/word for word/);
  });
});
