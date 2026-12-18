import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "../../api/http";

// Mirrors the server's enums (server/prisma/schema.prisma).
export const APPLICATION_STATUSES = [
  "SAVED",
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "WITHDRAWN",
] as const;
export const WORK_ARRANGEMENTS = ["ONSITE", "HYBRID", "REMOTE"] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number];

export const JOBS_PAGE_SIZE = 20;
export const MAX_PAGE = 10_000; // the server's limit

export const jobSchema = z.object({
  id: z.string(),
  company: z.string(),
  jobTitle: z.string(),
  location: z.string().nullable(),
  workArrangement: z.enum(WORK_ARRANGEMENTS).nullable(),
  salaryMin: z.number().int().nullable(),
  salaryMax: z.number().int().nullable(),
  salaryCurrency: z.string().nullable(),
  jobUrl: z.string().nullable(),
  jobDescription: z.string().nullable(),
  status: z.enum(APPLICATION_STATUSES),
  /** A calendar date, "YYYY-MM-DD". */
  appliedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  recruiterName: z.string().nullable(),
  recruiterEmail: z.string().nullable(),
  notes: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const count = z.number().int().nonnegative();

export const jobPageSchema = z.object({
  data: z.array(jobSchema),
  meta: z.object({ page: count, pageSize: count, total: count, totalPages: count }),
});

export type Job = z.infer<typeof jobSchema>;
export type JobPage = z.infer<typeof jobPageSchema>;

export const jobsKeys = {
  all: ["jobs"] as const,
  list: (page: number) => ["jobs", "list", { page }] as const,
};

/** One page of the user's applications, most recently updated first. */
export function jobsListQuery(page: number) {
  return queryOptions({
    queryKey: jobsKeys.list(page),
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(JOBS_PAGE_SIZE) });
      return apiRequest(`/jobs?${params.toString()}`, { schema: jobPageSchema, signal });
    },
    // Keep showing the current page while the next one loads, instead of a blank table.
    placeholderData: keepPreviousData,
  });
}
