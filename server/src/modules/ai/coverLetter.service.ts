import type { AiService } from "./ai.service.js";
import { coverLetterSchema } from "./coverLetter.schemas.js";
import type { CoverLetter, CoverLetterReply, CoverLetterRequest } from "./coverLetter.schemas.js";
import { isQuotedFrom } from "./evidence.js";

/** Thinking plus a short letter; the configured AI_MAX_OUTPUT_TOKENS still caps it. */
export const COVER_LETTER_MAX_OUTPUT_TOKENS = 4000;

export const COVER_LETTER_SYSTEM_PROMPT = `You write a cover letter for a job application, for the candidate to review, edit and send.

Use only the information supplied. The candidate's background is exactly what the resume states: never invent or embellish employers, job titles, dates, achievements, numbers, technical skills, education or qualifications. If the job asks for something the resume doesn't show, don't claim it; focus on what the resume does show.

- Write 250 to 350 words: a greeting, three or four short paragraphs and a sign-off.
- Address it to the hiring team at the company; never invent a recipient's name.
- Name the job title and company, and connect the candidate's real experience to the job's main requirements.
- Plain text only: no Markdown, no placeholders such as [Your Name] or [Address].
- Sign off with the candidate's name only if the resume gives it; otherwise end with "Sincerely,".
- Write in the language of the job description, in a professional, confident and specific tone.

In claims, list every statement the letter makes about the candidate, each with a quote copied word for word from the resume that proves it.`;

/** Checks each claim's quote against the resume; the user sees the ones that fail. */
export function unverifiedClaims(reply: CoverLetterReply, resume: string): string[] {
  return reply.claims
    .filter((item) => !isQuotedFrom(resume, item.evidence))
    .map((item) => item.claim);
}

export async function generateCoverLetter(
  ai: AiService,
  userId: string,
  input: CoverLetterRequest,
  signal?: AbortSignal,
): Promise<CoverLetter> {
  const result = await ai.runStructured(
    {
      userId,
      feature: "COVER_LETTER",
      system: COVER_LETTER_SYSTEM_PROMPT,
      inputs: [
        { tag: "resume", label: "Resume or experience", text: input.resumeText },
        { tag: "company_name", label: "Company name", text: input.companyName },
        { tag: "job_title", label: "Job title", text: input.jobTitle },
        { tag: "job_description", label: "Job description", text: input.jobDescription },
      ],
      maxOutputTokens: COVER_LETTER_MAX_OUTPUT_TOKENS,
      signal,
    },
    coverLetterSchema,
  );
  return {
    letter: result.data.letter,
    unverifiedClaims: unverifiedClaims(result.data, input.resumeText),
  };
}
