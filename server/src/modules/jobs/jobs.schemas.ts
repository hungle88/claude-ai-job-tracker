import { z } from "zod";
import { ApplicationStatus, WorkArrangement } from "../../generated/prisma/enums.js";

export const MAX_SALARY = 10_000_000;

/** Optional text that may be cleared: "" and whitespace-only become null. */
function clearable<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    schema.nullable(),
  );
}

const requiredText = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(200, `${label} must be at most 200 characters`);

const salary = z
  .number({ error: "Salary must be a whole number" })
  .int("Salary must be a whole number")
  .min(0, "Salary cannot be negative")
  .max(MAX_SALARY, `Salary must be at most ${MAX_SALARY.toLocaleString("en-US")}`)
  .nullable();

/** Every writable field. userId, id and timestamps are never accepted from clients. */
const optionalFields = {
  location: clearable(z.string().trim().max(200, "Location must be at most 200 characters")),
  workArrangement: z.enum(WorkArrangement).nullable(),
  salaryMin: salary,
  salaryMax: salary,
  salaryCurrency: clearable(
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter code such as USD"),
  ),
  jobUrl: clearable(
    z
      .string()
      .trim()
      .max(2048, "URL must be at most 2048 characters")
      .pipe(z.url({ protocol: /^https?$/, error: "Enter a valid http or https URL" })),
  ),
  jobDescription: clearable(
    z.string().trim().max(20_000, "Job description must be at most 20,000 characters"),
  ),
  status: z.enum(ApplicationStatus),
  appliedDate: clearable(z.iso.date("Applied date must be a date in YYYY-MM-DD format")),
  recruiterName: clearable(
    z.string().trim().max(200, "Recruiter name must be at most 200 characters"),
  ),
  recruiterEmail: clearable(
    z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid recruiter email")),
  ),
  notes: clearable(z.string().trim().max(10_000, "Notes must be at most 10,000 characters")),
};

export const createJobSchema = z.strictObject({
  company: requiredText("Company"),
  jobTitle: requiredText("Job title"),
  location: optionalFields.location.optional(),
  workArrangement: optionalFields.workArrangement.optional(),
  salaryMin: optionalFields.salaryMin.optional(),
  salaryMax: optionalFields.salaryMax.optional(),
  salaryCurrency: optionalFields.salaryCurrency.optional(),
  jobUrl: optionalFields.jobUrl.optional(),
  jobDescription: optionalFields.jobDescription.optional(),
  status: optionalFields.status.optional(),
  appliedDate: optionalFields.appliedDate.optional(),
  recruiterName: optionalFields.recruiterName.optional(),
  recruiterEmail: optionalFields.recruiterEmail.optional(),
  notes: optionalFields.notes.optional(),
});

export const updateJobSchema = createJobSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

export const MAX_PAGE = 10_000;
export const MAX_PAGE_SIZE = 100;
export const JOB_SORT_FIELDS = ["updatedAt", "appliedDate", "company"] as const;

/**
 * A scalar query parameter. Express's query parser turns a repeated key into an array, which is
 * rejected rather than silently picking one value.
 */
function single<T extends z.ZodType>(schema: T) {
  return z.preprocess((value, ctx) => {
    if (Array.isArray(value)) {
      ctx.addIssue({ code: "custom", message: "Provide this parameter only once" });
      return z.NEVER;
    }
    return value;
  }, schema);
}

/** A multi-value filter: `?status=A,B` and `?status=A&status=B` both work; duplicates collapse. */
function multi<T extends z.ZodType<string>>(item: T) {
  return z.preprocess((value) => {
    if (value === undefined) return undefined;
    const raw: unknown[] = Array.isArray(value) ? (value as unknown[]) : [value];
    const parts = raw
      .flatMap((v): unknown[] => (typeof v === "string" ? v.split(",") : [v]))
      .map((v) => (typeof v === "string" ? v.trim() : v))
      .filter((v) => v !== "");
    return parts.length === 0 ? undefined : [...new Set(parts)];
  }, z.array(item).optional());
}

export const listJobsQuerySchema = z
  .strictObject({
    q: single(
      z
        .string()
        .trim()
        .max(100, "Search must be at most 100 characters")
        .transform((v) => (v === "" ? undefined : v))
        .optional(),
    ),
    status: multi(z.enum(ApplicationStatus)),
    workArrangement: multi(z.enum(WorkArrangement)),
    sortBy: single(z.enum(JOB_SORT_FIELDS).default("updatedAt")),
    sortOrder: single(z.enum(["asc", "desc"]).optional()),
    page: single(z.coerce.number().int().min(1).max(MAX_PAGE).default(1)),
    pageSize: single(z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20)),
  })
  .transform((query) => ({
    ...query,
    // Names read naturally A→Z; dates read newest first.
    sortOrder: query.sortOrder ?? (query.sortBy === "company" ? "asc" : "desc"),
  }));

// Prisma's cuid(): "c" followed by 24 lowercase letters or digits.
export const jobIdSchema = z.string().regex(/^c[a-z0-9]{24}$/);

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type ListJobsQuery = z.infer<typeof listJobsQuerySchema>;

export interface SalaryFields {
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
}

/**
 * Cross-field salary rules, checked on the final values (stored values merged with a PATCH).
 * Returns field errors in the same shape as z.flattenError, or undefined when valid.
 */
export function salaryErrors(values: SalaryFields): Record<string, string[]> | undefined {
  const errors: Record<string, string[]> = {};
  if (
    values.salaryMin !== null &&
    values.salaryMax !== null &&
    values.salaryMin > values.salaryMax
  ) {
    errors.salaryMax = ["Maximum salary must be greater than or equal to the minimum"];
  }
  if ((values.salaryMin !== null || values.salaryMax !== null) && values.salaryCurrency === null) {
    errors.salaryCurrency = ["Currency is required when a salary is set"];
  }
  return Object.keys(errors).length > 0 ? errors : undefined;
}
