import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { describe, expect, it } from "vitest";
import {
  analyzeJobSchema,
  jobAnalysisSchema,
  type JobAnalysis,
} from "../src/modules/ai/jobAnalysis.schemas.js";
import { isQuotedFrom } from "../src/modules/ai/evidence.js";
import {
  JOB_ANALYSIS_SYSTEM_PROMPT,
  UNVERIFIED_EVIDENCE_NOTE,
  verifyEvidence,
} from "../src/modules/ai/jobAnalysis.service.js";

const resume = `Jane Doe — Senior Engineer
Built a payments API in TypeScript and Node.js serving 2M requests per day.
Led a team of 4 engineers; introduced “code review” guidelines.`;

const longText = (n: number) => "x".repeat(n);

describe("analyze-job request", () => {
  it("accepts and trims both documents", () => {
    expect(
      analyzeJobSchema.parse({ resumeText: `  ${longText(50)}  `, jobDescription: longText(60) }),
    ).toEqual({ resumeText: longText(50), jobDescription: longText(60) });
  });

  it.each([
    ["a missing job description", { resumeText: longText(50) }],
    ["a short resume", { resumeText: longText(49), jobDescription: longText(50) }],
    [
      "whitespace padding to the minimum",
      { resumeText: ` ${longText(48)} `, jobDescription: longText(50) },
    ],
    ["a resume over the limit", { resumeText: longText(50_001), jobDescription: longText(50) }],
    ["a non-string", { resumeText: 5, jobDescription: longText(50) }],
    ["an unknown key", { resumeText: longText(50), jobDescription: longText(50), userId: "u" }],
  ])("rejects %s", (_, body) => {
    expect(analyzeJobSchema.safeParse(body).success).toBe(false);
  });
});

const analysis: JobAnalysis = {
  summary: "A good fit.",
  matchingSkills: [
    { skill: "TypeScript", evidence: "Built a payments API in TypeScript" },
    { skill: "Kubernetes", evidence: "Deployed services on Kubernetes" }, // not in the resume
  ],
  missingSkills: [{ skill: "Go", status: "missing", note: "Not mentioned." }],
  strengths: [
    { point: "Leadership", evidence: "Led a team of 4 engineers" },
    { point: "Scale", evidence: "serving 20M requests per day" }, // misquoted
  ],
  experienceGaps: [{ requirement: "5 years of Go", gap: "No Go experience shown." }],
  recommendations: [{ action: "Quantify the team's results.", reason: "Shows impact." }],
};

describe("evidence check", () => {
  it.each([
    ["an exact quote", "Built a payments API in TypeScript", true],
    ["different case and line breaks", "built a PAYMENTS api\nin typescript", true],
    ["curly and straight quotes", 'introduced "code review" guidelines', true],
    ["a quote wrapped in quotation marks", '"Led a team of 4 engineers"', true],
    ["parts joined by an ellipsis", "Built a payments API … 2M requests per day", true],
    ["a changed number", "Led a team of 40 engineers", false],
    ["a paraphrase", "Managed four engineers", false],
    ["one part missing after an ellipsis", "Built a payments API ... in Go", false],
    ["an empty quote", ' "" ', false],
  ])("%s → %s", (_, quote, expected) => {
    expect(isQuotedFrom(resume, quote)).toBe(expected);
  });

  it("demotes unproven matches to unverified and drops unproven strengths", () => {
    const checked = verifyEvidence(analysis, resume);
    expect(checked.matchingSkills).toEqual([analysis.matchingSkills[0]]);
    expect(checked.missingSkills).toEqual([
      { skill: "Go", status: "missing", note: "Not mentioned." },
      { skill: "Kubernetes", status: "unverified", note: UNVERIFIED_EVIDENCE_NOTE },
    ]);
    expect(checked.strengths).toEqual([analysis.strengths[0]]);
    expect(checked.summary).toBe(analysis.summary);
    expect(checked.experienceGaps).toEqual(analysis.experienceGaps);
    expect(checked.recommendations).toEqual(analysis.recommendations);
  });
});

describe("analysis result schema", () => {
  it("accepts a complete result", () => {
    expect(jobAnalysisSchema.parse(analysis)).toEqual(analysis);
  });

  it.each([
    ["a missing list", { ...analysis, strengths: undefined }],
    ["an empty summary", { ...analysis, summary: "  " }],
    [
      "an unknown status",
      { ...analysis, missingSkills: [{ skill: "Go", status: "maybe", note: "n" }] },
    ],
    ["an over-long summary", { ...analysis, summary: longText(1501) }],
    [
      "too many matches",
      { ...analysis, matchingSkills: Array.from({ length: 26 }, () => analysis.matchingSkills[0]) },
    ],
    ["a skill without evidence", { ...analysis, matchingSkills: [{ skill: "TypeScript" }] }],
  ])("rejects %s", (_, value) => {
    expect(jobAnalysisSchema.safeParse(value).success).toBe(false);
  });

  it("converts to a strict JSON schema for structured outputs", () => {
    const { schema } = betaZodOutputFormat(jobAnalysisSchema);
    expect(schema).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: [
        "summary",
        "matchingSkills",
        "missingSkills",
        "strengths",
        "experienceGaps",
        "recommendations",
      ],
    });
  });
});

describe("analysis instructions", () => {
  it("forbid inventing qualifications and require word-for-word evidence", () => {
    expect(JOB_ANALYSIS_SYSTEM_PROMPT).toMatch(/never assume, infer or invent/);
    expect(JOB_ANALYSIS_SYSTEM_PROMPT).toMatch(/word for word/);
    expect(JOB_ANALYSIS_SYSTEM_PROMPT).toMatch(/Never suggest adding skills or experience/);
  });
});
