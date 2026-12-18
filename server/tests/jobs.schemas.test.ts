import { describe, expect, it } from "vitest";
import {
  createJobSchema,
  jobIdSchema,
  listJobsQuerySchema,
  salaryErrors,
  updateJobSchema,
} from "../src/modules/jobs/jobs.schemas.js";

const minimal = { company: "Example Corp", jobTitle: "Engineer" };

describe("createJobSchema", () => {
  it("accepts the minimum and trims text", () => {
    expect(createJobSchema.parse({ company: "  Example Corp ", jobTitle: " Engineer " })).toEqual(
      minimal,
    );
  });

  it("normalises currency, recruiter email and blank optional text", () => {
    const parsed = createJobSchema.parse({
      ...minimal,
      salaryCurrency: "usd",
      recruiterEmail: " Recruiter@Example.COM ",
      location: "   ",
      notes: "",
    });
    expect(parsed).toMatchObject({
      salaryCurrency: "USD",
      recruiterEmail: "recruiter@example.com",
      location: null,
      notes: null,
    });
  });

  it.each([
    ["missing company", { jobTitle: "Engineer" }, "company"],
    ["blank job title", { company: "Example Corp", jobTitle: "  " }, "jobTitle"],
    ["company over 200 characters", { ...minimal, company: "x".repeat(201) }, "company"],
    ["an unknown status", { ...minimal, status: "ACCEPTED" }, "status"],
    ["the old WISHLIST status", { ...minimal, status: "WISHLIST" }, "status"],
    ["an unknown work arrangement", { ...minimal, workArrangement: "OFFICE" }, "workArrangement"],
    ["a negative salary", { ...minimal, salaryMin: -1 }, "salaryMin"],
    ["a fractional salary", { ...minimal, salaryMax: 100.5 }, "salaryMax"],
    ["a salary sent as a string", { ...minimal, salaryMin: "100000" }, "salaryMin"],
    ["a salary over the cap", { ...minimal, salaryMax: 10_000_001 }, "salaryMax"],
    ["a 4-letter currency", { ...minimal, salaryCurrency: "USDX" }, "salaryCurrency"],
    ["a javascript: URL", { ...minimal, jobUrl: "javascript:alert(1)" }, "jobUrl"],
    ["a non-URL", { ...minimal, jobUrl: "not a url" }, "jobUrl"],
    ["an invalid date", { ...minimal, appliedDate: "2026-02-30" }, "appliedDate"],
    [
      "a datetime instead of a date",
      { ...minimal, appliedDate: "2026-02-01T10:00:00Z" },
      "appliedDate",
    ],
    ["an invalid recruiter email", { ...minimal, recruiterEmail: "nope" }, "recruiterEmail"],
    ["notes over 10,000 characters", { ...minimal, notes: "x".repeat(10_001) }, "notes"],
  ])("rejects %s", (_label, input, field) => {
    const result = createJobSchema.safeParse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toContain(field);
  });

  it.each(["userId", "id", "createdAt"])("rejects the server-owned field %s", (field) => {
    const result = createJobSchema.safeParse({ ...minimal, [field]: "x" });
    expect(result.success).toBe(false);
  });

  it("accepts every supported status", () => {
    for (const status of [
      "SAVED",
      "APPLIED",
      "SCREENING",
      "INTERVIEW",
      "OFFER",
      "REJECTED",
      "WITHDRAWN",
    ]) {
      expect(createJobSchema.parse({ ...minimal, status }).status).toBe(status);
    }
  });
});

describe("updateJobSchema", () => {
  it("accepts a single field and null to clear", () => {
    expect(updateJobSchema.parse({ location: null })).toEqual({ location: null });
    expect(updateJobSchema.parse({ status: "OFFER" })).toEqual({ status: "OFFER" });
  });

  it("rejects an empty body and blank required fields", () => {
    expect(updateJobSchema.safeParse({}).success).toBe(false);
    expect(updateJobSchema.safeParse({ company: "" }).success).toBe(false);
    expect(updateJobSchema.safeParse({ company: null }).success).toBe(false);
  });
});

describe("salaryErrors", () => {
  it("accepts no salary, or a consistent range with a currency", () => {
    expect(
      salaryErrors({ salaryMin: null, salaryMax: null, salaryCurrency: null }),
    ).toBeUndefined();
    expect(salaryErrors({ salaryMin: 100, salaryMax: 100, salaryCurrency: "USD" })).toBeUndefined();
    expect(
      salaryErrors({ salaryMin: 100, salaryMax: null, salaryCurrency: "EUR" }),
    ).toBeUndefined();
  });

  it("rejects min above max, and a salary without a currency", () => {
    expect(salaryErrors({ salaryMin: 200, salaryMax: 100, salaryCurrency: "USD" })).toHaveProperty(
      "salaryMax",
    );
    expect(salaryErrors({ salaryMin: null, salaryMax: 100, salaryCurrency: null })).toHaveProperty(
      "salaryCurrency",
    );
  });
});

describe("listJobsQuerySchema and jobIdSchema", () => {
  it("defaults and coerces pagination, capping pageSize at 100", () => {
    expect(listJobsQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
    expect(listJobsQuerySchema.parse({ page: "3", pageSize: "50" })).toEqual({
      page: 3,
      pageSize: 50,
    });
    expect(listJobsQuerySchema.safeParse({ pageSize: "101" }).success).toBe(false);
    expect(listJobsQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(listJobsQuerySchema.safeParse({ page: "abc" }).success).toBe(false);
  });

  it("accepts a cuid and rejects anything else", () => {
    expect(jobIdSchema.safeParse("cmabc1234567890abcdefghij").success).toBe(true);
    for (const bad of ["1", "../etc", "CMABC1234567890ABCDEFGHIJ", "c" + "a".repeat(25)]) {
      expect(jobIdSchema.safeParse(bad).success).toBe(false);
    }
  });
});
