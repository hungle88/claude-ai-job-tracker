import { z } from "zod";

// Mirrors the server's rules for POST /api/ai/analyze-job and /api/ai/cover-letter.
export const MIN_DOCUMENT_CHARS = 50;
export const MAX_DOCUMENT_CHARS = 50_000;

/** A pasted document: `name` heads the length messages, `empty` is shown when it's blank. */
export function documentText(name: string, empty = `Paste the ${name.toLowerCase()}`) {
  return z
    .string()
    .trim()
    .min(1, { error: empty })
    .min(MIN_DOCUMENT_CHARS, {
      error: `${name} must be at least ${String(MIN_DOCUMENT_CHARS)} characters`,
    })
    .max(MAX_DOCUMENT_CHARS, {
      error: `${name} must be at most ${MAX_DOCUMENT_CHARS.toLocaleString("en-US")} characters`,
    });
}

export const analysisFormSchema = z.object({
  resumeText: documentText("Resume"),
  jobDescription: documentText("Job description"),
});

export type AnalysisFormValues = z.input<typeof analysisFormSchema>;

export const ANALYSIS_FORM_FIELDS = ["resumeText", "jobDescription"] as const;
