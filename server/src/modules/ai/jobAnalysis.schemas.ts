import { z } from "zod";

export const MIN_DOCUMENT_CHARS = 50;
export const MAX_DOCUMENT_CHARS = 50_000;

export function documentText(name: string) {
  return z
    .string()
    .trim()
    .min(MIN_DOCUMENT_CHARS, {
      error: `${name} must be at least ${String(MIN_DOCUMENT_CHARS)} characters`,
    })
    .max(MAX_DOCUMENT_CHARS, {
      error: `${name} must be at most ${MAX_DOCUMENT_CHARS.toLocaleString("en-US")} characters`,
    });
}

export const analyzeJobSchema = z.strictObject({
  resumeText: documentText("Resume"),
  jobDescription: documentText("Job description"),
});

export type AnalyzeJobInput = z.infer<typeof analyzeJobSchema>;

const text = (max: number) => z.string().trim().min(1).max(max);
const evidence = text(400).describe(
  "Copied word for word from the resume, a phrase or sentence long. Never reworded or invented.",
);

/**
 * What Claude must return, also the check its reply must pass. The limits reach Claude only as
 * descriptions (structured outputs don't enforce them); this schema enforces them.
 */
export const jobAnalysisSchema = z.object({
  summary: text(1500).describe("Two to four sentences on how well the resume fits the job."),
  matchingSkills: z
    .array(
      z.object({
        skill: text(100).describe("A skill or requirement from the job description."),
        evidence,
      }),
    )
    .max(25)
    .describe("Job requirements the resume shows directly, each with a quote proving it."),
  missingSkills: z
    .array(
      z.object({
        skill: text(100),
        status: z
          .enum(["missing", "unverified"])
          .describe(
            "missing: the resume doesn't mention it. unverified: the resume suggests it but doesn't state it.",
          ),
        note: text(400).describe("Why, in one sentence."),
      }),
    )
    .max(25)
    .describe("Job requirements the resume doesn't show."),
  strengths: z
    .array(z.object({ point: text(300), evidence }))
    .max(10)
    .describe("What makes the candidate strong for this job, each with a quote."),
  experienceGaps: z
    .array(
      z.object({
        requirement: text(300).describe("The experience the job asks for."),
        gap: text(400).describe("What the resume shows instead, or that it shows nothing."),
      }),
    )
    .max(10),
  recommendations: z
    .array(
      z.object({
        action: text(400).describe(
          "A change to the resume or a next step. Never suggest claiming experience the resume doesn't show.",
        ),
        reason: text(400),
      }),
    )
    .max(10),
});

export type JobAnalysis = z.infer<typeof jobAnalysisSchema>;
