import { describe, expect, it } from "vitest";
import {
  changedFields,
  jobFormSchema,
  jobToInput,
  toFormValues,
} from "../src/features/applications/jobForm";
import type { JobFormValues } from "../src/features/applications/jobForm";
import { makeJob } from "./support/jobs";

const blank = toFormValues();
const parse = (values: Partial<JobFormValues>) =>
  jobFormSchema.safeParse({ ...blank, company: "Acme", jobTitle: "Engineer", ...values });
const errorsOf = (values: Partial<JobFormValues>) => {
  const result = parse(values);
  if (result.success) return {};
  const errors: Record<string, string | undefined> = {};
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
  return errors;
};

describe("jobFormSchema", () => {
  it("turns a minimal form into an API payload with nulls for empty fields", () => {
    const result = parse({ company: "  Acme  ", jobTitle: " Engineer " });
    expect(result.success && result.data).toEqual({
      company: "Acme",
      jobTitle: "Engineer",
      location: null,
      workArrangement: null,
      jobUrl: null,
      status: "SAVED",
      appliedDate: null,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      recruiterName: null,
      recruiterEmail: null,
      jobDescription: null,
      notes: null,
    });
  });

  it("normalises numbers, currency and email", () => {
    const result = parse({
      salaryMin: "120,000",
      salaryMax: " 150 000 ",
      salaryCurrency: "usd",
      recruiterEmail: " Jordan@Example.COM ",
      workArrangement: "REMOTE",
      appliedDate: "2026-11-01",
      location: "   ",
    });
    expect(result.success && result.data).toMatchObject({
      salaryMin: 120000,
      salaryMax: 150000,
      salaryCurrency: "USD",
      recruiterEmail: "jordan@example.com",
      workArrangement: "REMOTE",
      appliedDate: "2026-11-01",
      location: null,
    });
  });

  it.each([
    [{ company: "" }, "company", "Company is required"],
    [{ jobTitle: "   " }, "jobTitle", "Job title is required"],
    [{ company: "x".repeat(201) }, "company", "Company must be at most 200 characters"],
    [{ notes: "x".repeat(10_001) }, "notes", "Notes must be at most 10,000 characters"],
    [
      { salaryMin: "abc", salaryCurrency: "USD" },
      "salaryMin",
      "Enter a whole number, such as 85000",
    ],
    [
      { salaryMin: "85000.50", salaryCurrency: "USD" },
      "salaryMin",
      "Enter a whole number, such as 85000",
    ],
    [{ salaryMin: "-5", salaryCurrency: "USD" }, "salaryMin", "Salary cannot be negative"],
    [
      { salaryMax: "10000001", salaryCurrency: "USD" },
      "salaryMax",
      "Salary must be at most 10,000,000",
    ],
    [
      { salaryMin: "100", salaryMax: "99", salaryCurrency: "USD" },
      "salaryMax",
      "Maximum salary must be greater than or equal to the minimum",
    ],
    [{ salaryMin: "100" }, "salaryCurrency", "Currency is required when a salary is set"],
    [{ salaryCurrency: "US" }, "salaryCurrency", "Enter a 3-letter currency code, such as USD"],
    [{ salaryCurrency: "U5D" }, "salaryCurrency", "Enter a 3-letter currency code, such as USD"],
    [
      { jobUrl: "ftp://jobs.example.com" },
      "jobUrl",
      "Enter a full web address starting with http:// or https://",
    ],
    [
      { jobUrl: "jobs.example.com" },
      "jobUrl",
      "Enter a full web address starting with http:// or https://",
    ],
    [
      { recruiterEmail: "not-an-email" },
      "recruiterEmail",
      "Enter a valid email address, such as name@example.com",
    ],
    [{ appliedDate: "2026-02-30" }, "appliedDate", "Enter a real date, such as 2026-11-01"],
  ] as const)("rejects %j on %s", (values, field, message) => {
    expect(errorsOf(values)[field]).toBe(message);
  });

  it("accepts the limits themselves", () => {
    expect(
      parse({
        company: "x".repeat(200),
        salaryMin: "0",
        salaryMax: "10000000",
        salaryCurrency: "EUR",
        jobUrl: "http://example.com/job",
      }).success,
    ).toBe(true);
  });
});

describe("edit helpers", () => {
  const job = makeJob();

  it("fills the form from a job, with empty strings for missing values", () => {
    const values = toFormValues(makeJob({ location: null, salaryMin: 0, workArrangement: null }));
    expect(values.location).toBe("");
    expect(values.salaryMin).toBe("0");
    expect(values.workArrangement).toBe("");
  });

  it("round-trips an unchanged job to no changes", () => {
    const result = jobFormSchema.safeParse(toFormValues(job));
    if (!result.success) throw new Error("the job's own values must be valid");
    expect(changedFields(jobToInput(job), result.data)).toEqual({});
  });

  it("lists only the fields that changed, with null for a cleared one", () => {
    const after = { ...jobToInput(job), status: "OFFER" as const, location: null };
    expect(changedFields(jobToInput(job), after)).toEqual({ status: "OFFER", location: null });
  });
});
