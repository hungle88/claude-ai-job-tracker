import type { AiService } from "./ai.service.js";
import { jobAnalysisSchema } from "./jobAnalysis.schemas.js";
import type { AnalyzeJobInput, JobAnalysis } from "./jobAnalysis.schemas.js";

/** Thinking plus the JSON reply; the configured AI_MAX_OUTPUT_TOKENS still caps it. */
export const JOB_ANALYSIS_MAX_OUTPUT_TOKENS = 8000;

export const JOB_ANALYSIS_SYSTEM_PROMPT = `You compare a candidate's resume with a job description and report how well they fit, for the candidate to read.

Judge only from what the resume says. The candidate's qualifications are exactly what the resume states: never assume, infer or invent experience, skills, employers, dates or results.

- A skill counts as matching only when the resume states it. Its evidence is a quote copied word for word from the resume.
- If the resume only suggests a skill (a related tool, a vague phrase), list it under missingSkills as "unverified" and say what is suggested.
- If the resume doesn't mention a requirement at all, list it as "missing".
- Strengths also need a word-for-word quote from the resume.
- Recommendations help the candidate present real experience better or close real gaps (learning, projects, certifications). Never suggest adding skills or experience to the resume that it doesn't already show.
- Write plainly, in the second person ("your resume"), in the language of the job description.
- Fill every field. Use empty lists where there is nothing to report.`;

/** Lowercase, one space for any whitespace, plain quotes and hyphens: for comparing quotes. */
function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True if the quote appears in the resume. A quote may skip text with an ellipsis; each part must
 * then appear. Surrounding quotation marks are ignored.
 */
export function isQuotedFrom(resume: string, quote: string): boolean {
  const source = normalize(resume);
  const parts = normalize(quote)
    .replace(/^["']+|["']+$/g, "")
    .split(/\s*(?:\.\.\.|…)\s*/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  return parts.length > 0 && parts.every((part) => source.includes(part));
}

export const UNVERIFIED_EVIDENCE_NOTE =
  "The AI listed this as a match, but its quote isn't in your resume, so it isn't counted.";

/**
 * The model's claims are checked against the resume, not trusted: a match whose quote isn't in
 * the resume becomes unverified, and a strength whose quote isn't there is dropped.
 */
export function verifyEvidence(analysis: JobAnalysis, resume: string): JobAnalysis {
  const matching = analysis.matchingSkills.filter((item) => isQuotedFrom(resume, item.evidence));
  const demoted = analysis.matchingSkills
    .filter((item) => !isQuotedFrom(resume, item.evidence))
    .map((item) => ({
      skill: item.skill,
      status: "unverified" as const,
      note: UNVERIFIED_EVIDENCE_NOTE,
    }));
  return {
    ...analysis,
    matchingSkills: matching,
    missingSkills: [...analysis.missingSkills, ...demoted],
    strengths: analysis.strengths.filter((item) => isQuotedFrom(resume, item.evidence)),
  };
}

export async function analyzeJob(
  ai: AiService,
  userId: string,
  input: AnalyzeJobInput,
  signal?: AbortSignal,
): Promise<JobAnalysis> {
  const result = await ai.runStructured(
    {
      userId,
      feature: "RESUME_ANALYSIS",
      system: JOB_ANALYSIS_SYSTEM_PROMPT,
      inputs: [
        { tag: "resume", label: "Resume", text: input.resumeText },
        { tag: "job_description", label: "Job description", text: input.jobDescription },
      ],
      maxOutputTokens: JOB_ANALYSIS_MAX_OUTPUT_TOKENS,
      signal,
    },
    jobAnalysisSchema,
  );
  return verifyEvidence(result.data, input.resumeText);
}
