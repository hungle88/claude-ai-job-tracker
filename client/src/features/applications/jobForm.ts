import { z } from "zod";
import { APPLICATION_STATUSES, WORK_ARRANGEMENTS } from "./api";
import type { ApplicationStatus, Job, JobChanges, JobInput, WorkArrangement } from "./api";

// Mirrors server/src/modules/jobs/jobs.schemas.ts; the server stays the authority.
export const MAX_SALARY = 10_000_000;
export const LIMITS = {
  text: 200,
  url: 2048,
  email: 254,
  description: 20_000,
  notes: 10_000,
} as const;

/** The form's own values: what the inputs hold, always strings ("" = not set). */
export interface JobFormValues {
  company: string;
  jobTitle: string;
  location: string;
  workArrangement: WorkArrangement | "";
  jobUrl: string;
  status: ApplicationStatus;
  appliedDate: string;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  recruiterName: string;
  recruiterEmail: string;
  jobDescription: string;
  notes: string;
}

export const JOB_FORM_FIELDS = [
  "company",
  "jobTitle",
  "location",
  "workArrangement",
  "jobUrl",
  "status",
  "appliedDate",
  "salaryMin",
  "salaryMax",
  "salaryCurrency",
  "recruiterName",
  "recruiterEmail",
  "jobDescription",
  "notes",
] as const satisfies readonly (keyof JobFormValues)[];

const tooLong = (label: string, max: number) =>
  `${label} must be at most ${max.toLocaleString("en-US")} characters`;

const requiredText = (label: string) =>
  z.string().trim().min(1, `${label} is required`).max(LIMITS.text, tooLong(label, LIMITS.text));

/** Optional text: trimmed, and "" becomes null (clears the field). */
const optionalText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .max(max, tooLong(label, max))
    .transform((value) => (value === "" ? null : value));

/** An optional text value that must also pass `check` when present. */
const optionalChecked = (max: number, label: string, check: z.ZodType, message: string) =>
  optionalText(label, max).refine((value) => value === null || check.safeParse(value).success, {
    error: message,
  });

/** "85000", "85,000" or "85 000" → 85000; "" → null. */
const salary = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    if (value.startsWith("-")) {
      ctx.addIssue({ code: "custom", message: "Salary cannot be negative" });
      return z.NEVER;
    }
    const digits = value.replace(/[,\s]/g, "");
    if (!/^\d+$/.test(digits)) {
      ctx.addIssue({ code: "custom", message: "Enter a whole number, such as 85000" });
      return z.NEVER;
    }
    const amount = Number(digits);
    if (amount > MAX_SALARY) {
      ctx.addIssue({
        code: "custom",
        message: `Salary must be at most ${MAX_SALARY.toLocaleString("en-US")}`,
      });
      return z.NEVER;
    }
    return amount;
  });

export const jobFormSchema = z
  .object({
    company: requiredText("Company"),
    jobTitle: requiredText("Job title"),
    location: optionalText("Location", LIMITS.text),
    workArrangement: z
      .enum([...WORK_ARRANGEMENTS, ""])
      .transform((value) => (value === "" ? null : value)),
    jobUrl: optionalChecked(
      LIMITS.url,
      "URL",
      z.url({ protocol: /^https?$/ }),
      "Enter a full web address starting with http:// or https://",
    ),
    status: z.enum(APPLICATION_STATUSES),
    appliedDate: optionalChecked(
      10,
      "Application date",
      z.iso.date(),
      "Enter a real date, such as 2026-11-01",
    ),
    salaryMin: salary,
    salaryMax: salary,
    salaryCurrency: z
      .string()
      .trim()
      .toUpperCase()
      .refine((value) => value === "" || /^[A-Z]{3}$/.test(value), {
        error: "Enter a 3-letter currency code, such as USD",
      })
      .transform((value) => (value === "" ? null : value)),
    recruiterName: optionalText("Recruiter name", LIMITS.text),
    recruiterEmail: z
      .string()
      .trim()
      .toLowerCase()
      .max(LIMITS.email, tooLong("Recruiter email", LIMITS.email))
      .refine((value) => value === "" || z.email().safeParse(value).success, {
        error: "Enter a valid email address, such as name@example.com",
      })
      .transform((value) => (value === "" ? null : value)),
    jobDescription: optionalText("Job description", LIMITS.description),
    notes: optionalText("Notes", LIMITS.notes),
  })
  .superRefine((input, ctx) => {
    // The same cross-field rules the server applies (salaryErrors).
    if (input.salaryMin !== null && input.salaryMax !== null && input.salaryMin > input.salaryMax) {
      ctx.addIssue({
        code: "custom",
        path: ["salaryMax"],
        message: "Maximum salary must be greater than or equal to the minimum",
      });
    }
    if ((input.salaryMin !== null || input.salaryMax !== null) && input.salaryCurrency === null) {
      ctx.addIssue({
        code: "custom",
        path: ["salaryCurrency"],
        message: "Currency is required when a salary is set",
      });
    }
  }) satisfies z.ZodType<JobInput, JobFormValues>;

/** The stored application as an API input, for comparing edits. */
export function jobToInput(job: Job): JobInput {
  return {
    company: job.company,
    jobTitle: job.jobTitle,
    location: job.location,
    workArrangement: job.workArrangement,
    jobUrl: job.jobUrl,
    status: job.status,
    appliedDate: job.appliedDate,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryCurrency: job.salaryCurrency,
    recruiterName: job.recruiterName,
    recruiterEmail: job.recruiterEmail,
    jobDescription: job.jobDescription,
    notes: job.notes,
  };
}

/** Form values for a new application, or for editing an existing one. */
export function toFormValues(job?: Job): JobFormValues {
  const text = (value: string | null | undefined) => value ?? "";
  const amount = (value: number | null | undefined) =>
    value === null || value === undefined ? "" : String(value);
  return {
    company: text(job?.company),
    jobTitle: text(job?.jobTitle),
    location: text(job?.location),
    workArrangement: job?.workArrangement ?? "",
    jobUrl: text(job?.jobUrl),
    status: job?.status ?? "SAVED",
    appliedDate: text(job?.appliedDate),
    salaryMin: amount(job?.salaryMin),
    salaryMax: amount(job?.salaryMax),
    salaryCurrency: text(job?.salaryCurrency),
    recruiterName: text(job?.recruiterName),
    recruiterEmail: text(job?.recruiterEmail),
    jobDescription: text(job?.jobDescription),
    notes: text(job?.notes),
  };
}

/** Only the fields whose value differs, so an edit never overwrites fields it didn't touch. */
export function changedFields(before: JobInput, after: JobInput): JobChanges {
  const changes: JobChanges = {};
  for (const key of JOB_FORM_FIELDS) {
    if (before[key] !== after[key]) Object.assign(changes, { [key]: after[key] });
  }
  return changes;
}
