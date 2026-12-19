import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "../../api/http";

/** Longer than the server's AI time limit (at most 120 s), so the server always answers first. */
export const AI_REQUEST_TIMEOUT_MS = 135_000;

export const aiStatusSchema = z.object({
  available: z.boolean(),
  limit: z.number().int().nonnegative(),
  used: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative(),
  resetsAt: z.string().nullable(),
});

export type AiStatus = z.infer<typeof aiStatusSchema>;

export const jobAnalysisSchema = z.object({
  summary: z.string(),
  matchingSkills: z.array(z.object({ skill: z.string(), evidence: z.string() })),
  missingSkills: z.array(
    z.object({ skill: z.string(), status: z.enum(["missing", "unverified"]), note: z.string() }),
  ),
  strengths: z.array(z.object({ point: z.string(), evidence: z.string() })),
  experienceGaps: z.array(z.object({ requirement: z.string(), gap: z.string() })),
  recommendations: z.array(z.object({ action: z.string(), reason: z.string() })),
});

export type JobAnalysis = z.infer<typeof jobAnalysisSchema>;

export const coverLetterSchema = z.object({
  letter: z.string(),
  unverifiedClaims: z.array(z.string()),
});

export type CoverLetter = z.infer<typeof coverLetterSchema>;

export interface CoverLetterInput {
  resumeText: string;
  companyName: string;
  jobTitle: string;
  jobDescription: string;
}

export interface AnalyzeJobInput {
  resumeText: string;
  jobDescription: string;
}

export const aiKeys = {
  all: ["ai"] as const,
  status: ["ai", "status"] as const,
};

export const aiStatusQuery = queryOptions({
  queryKey: aiKeys.status,
  queryFn: ({ signal }) => apiRequest("/ai/status", { schema: aiStatusSchema, signal }),
});

export async function analyzeJob(input: AnalyzeJobInput): Promise<JobAnalysis> {
  const { analysis } = await apiRequest("/ai/analyze-job", {
    method: "POST",
    body: input,
    schema: z.object({ analysis: jobAnalysisSchema }),
    timeoutMs: AI_REQUEST_TIMEOUT_MS,
  });
  return analysis;
}

/**
 * Sends the documents for analysis. The request holds the resume text, so the cache forgets it
 * at once; callers keep the result themselves and reset() the mutation when it settles.
 */
export function useAnalyzeJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...aiKeys.all, "analyze-job"],
    mutationFn: analyzeJob,
    gcTime: 0,
    onSettled: () => queryClient.invalidateQueries({ queryKey: aiKeys.status }),
  });
}

export async function generateCoverLetter(input: CoverLetterInput): Promise<CoverLetter> {
  const { coverLetter } = await apiRequest("/ai/cover-letter", {
    method: "POST",
    body: input,
    schema: z.object({ coverLetter: coverLetterSchema }),
    timeoutMs: AI_REQUEST_TIMEOUT_MS,
  });
  return coverLetter;
}

/** Like useAnalyzeJob: the cache forgets the request (and the resume in it) at once. */
export function useGenerateCoverLetter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [...aiKeys.all, "cover-letter"],
    mutationFn: generateCoverLetter,
    gcTime: 0,
    onSettled: () => queryClient.invalidateQueries({ queryKey: aiKeys.status }),
  });
}
