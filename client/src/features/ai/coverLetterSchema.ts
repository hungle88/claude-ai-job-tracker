import { z } from "zod";
import { documentText } from "./analysisSchema";

// Mirrors the server's rules for POST /api/ai/cover-letter.
export const MAX_NAME_CHARS = 200;

function shortText(name: string) {
  return z
    .string()
    .trim()
    .min(1, { error: `Enter the ${name.toLowerCase()}` })
    .max(MAX_NAME_CHARS, {
      error: `${name} must be at most ${String(MAX_NAME_CHARS)} characters`,
    });
}

export const coverLetterFormSchema = z.object({
  companyName: shortText("Company name"),
  jobTitle: shortText("Job title"),
  resumeText: documentText("Resume or experience", "Paste your resume or describe your experience"),
  jobDescription: documentText("Job description"),
});

export type CoverLetterFormValues = z.input<typeof coverLetterFormSchema>;

export const COVER_LETTER_FORM_FIELDS = [
  "companyName",
  "jobTitle",
  "resumeText",
  "jobDescription",
] as const;
