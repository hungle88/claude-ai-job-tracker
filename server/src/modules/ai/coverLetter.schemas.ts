import { z } from "zod";
import { documentText } from "./jobAnalysis.schemas.js";

export const MAX_NAME_CHARS = 200;

function shortText(name: string) {
  return z
    .string()
    .trim()
    .min(1, { error: `${name} is required` })
    .max(MAX_NAME_CHARS, {
      error: `${name} must be at most ${String(MAX_NAME_CHARS)} characters`,
    });
}

export const coverLetterRequestSchema = z.strictObject({
  resumeText: documentText("Resume or experience"),
  companyName: shortText("Company name"),
  jobTitle: shortText("Job title"),
  jobDescription: documentText("Job description"),
});

export type CoverLetterRequest = z.infer<typeof coverLetterRequestSchema>;

export const MIN_LETTER_CHARS = 300;
export const MAX_LETTER_CHARS = 4000;

/**
 * What Claude must return, also the check its reply must pass. Limits reach Claude only as
 * descriptions; this schema enforces them.
 */
export const coverLetterSchema = z.object({
  letter: z
    .string()
    .trim()
    .min(MIN_LETTER_CHARS)
    .max(MAX_LETTER_CHARS)
    .describe("The complete cover letter as plain text, paragraphs separated by blank lines."),
  claims: z
    .array(
      z.object({
        claim: z
          .string()
          .trim()
          .min(1)
          .max(300)
          .describe("A statement the letter makes about the candidate."),
        evidence: z
          .string()
          .trim()
          .min(1)
          .max(400)
          .describe("Copied word for word from the resume, proving the claim. Never reworded."),
      }),
    )
    .max(30)
    .describe(
      "Every statement the letter makes about the candidate's experience, skills, achievements or qualifications.",
    ),
});

export type CoverLetterReply = z.infer<typeof coverLetterSchema>;

export interface CoverLetter {
  letter: string;
  /** Claims whose quote isn't in the resume: the user should check them before sending. */
  unverifiedClaims: string[];
}
