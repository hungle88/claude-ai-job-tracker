import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "../../api/http";
import { toApiQuery } from "./listParams";
import type { JobListParams } from "./listParams";

import { APPLICATION_STATUSES, WORK_ARRANGEMENTS } from "./enums";
import type { ApplicationStatus, WorkArrangement } from "./enums";

export { APPLICATION_STATUSES, WORK_ARRANGEMENTS } from "./enums";
export type { ApplicationStatus, WorkArrangement } from "./enums";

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
  lists: ["jobs", "list"] as const,
  /** Every parameter is in the key; lists inside it are in canonical order. */
  list: (params: JobListParams) => ["jobs", "list", params] as const,
  detail: (id: string) => ["jobs", "detail", id] as const,
};

const jobResponseSchema = z.object({ job: jobSchema });

/** What the API accepts when creating: every writable field, null for "not set". */
export interface JobInput {
  company: string;
  jobTitle: string;
  location: string | null;
  workArrangement: WorkArrangement | null;
  jobUrl: string | null;
  status: ApplicationStatus;
  appliedDate: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  recruiterName: string | null;
  recruiterEmail: string | null;
  jobDescription: string | null;
  notes: string | null;
}

/** A PATCH body: only the fields that changed. */
export type JobChanges = Partial<JobInput>;

const jobPath = (id: string) => `/jobs/${encodeURIComponent(id)}`;

/** One page of the user's applications, as selected by the URL's search, filters and sort. */
export function jobsListQuery(params: JobListParams) {
  return queryOptions({
    queryKey: jobsKeys.list(params),
    // Passing the signal lets TanStack Query abort this request once its result is obsolete
    // (the filters changed before it finished).
    queryFn: ({ signal }) =>
      apiRequest(`/jobs?${toApiQuery(params)}`, { schema: jobPageSchema, signal }),
    // Keep showing the current rows while the next ones load, instead of a blank table.
    placeholderData: keepPreviousData,
  });
}

/** One application. A missing one, or another user's, is a 404 ApiError. */
export function jobQuery(id: string) {
  return queryOptions({
    queryKey: jobsKeys.detail(id),
    queryFn: async ({ signal }) => {
      const { job } = await apiRequest(jobPath(id), { schema: jobResponseSchema, signal });
      return job;
    },
  });
}

export async function createJob(input: JobInput): Promise<Job> {
  const { job } = await apiRequest("/jobs", {
    method: "POST",
    body: input,
    schema: jobResponseSchema,
  });
  return job;
}

export async function updateJob(id: string, changes: JobChanges): Promise<Job> {
  const { job } = await apiRequest(jobPath(id), {
    method: "PATCH",
    body: changes,
    schema: jobResponseSchema,
  });
  return job;
}

export function deleteJob(id: string): Promise<undefined> {
  return apiRequest(jobPath(id), { method: "DELETE" });
}
