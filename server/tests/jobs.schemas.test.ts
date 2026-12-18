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

describe("listJobsQuerySchema", () => {
  const parse = (query: Record<string, unknown>) => listJobsQuerySchema.safeParse(query);

  it("applies defaults: newest update first, page 1 of 20", () => {
    expect(listJobsQuerySchema.parse({})).toEqual({
      sortBy: "updatedAt",
      sortOrder: "desc",
      page: 1,
      pageSize: 20,
    });
  });

  it("defaults company sorting to A→Z and date sorting to newest first", () => {
    expect(listJobsQuerySchema.parse({ sortBy: "company" }).sortOrder).toBe("asc");
    expect(listJobsQuerySchema.parse({ sortBy: "appliedDate" }).sortOrder).toBe("desc");
    expect(listJobsQuerySchema.parse({ sortBy: "company", sortOrder: "desc" }).sortOrder).toBe(
      "desc",
    );
  });

  it("coerces numbers, trims search and drops an empty search", () => {
    expect(listJobsQuerySchema.parse({ page: "3", pageSize: "50", q: "  acme " })).toMatchObject({
      page: 3,
      pageSize: 50,
      q: "acme",
    });
    expect(listJobsQuerySchema.parse({ q: "   " }).q).toBeUndefined();
  });

  it("accepts comma-separated and repeated filters, removing duplicates and blanks", () => {
    expect(listJobsQuerySchema.parse({ status: "APPLIED, SCREENING,APPLIED" }).status).toEqual([
      "APPLIED",
      "SCREENING",
    ]);
    expect(
      listJobsQuerySchema.parse({ status: ["APPLIED", "OFFER"], workArrangement: "REMOTE," }),
    ).toMatchObject({ status: ["APPLIED", "OFFER"], workArrangement: ["REMOTE"] });
    expect(listJobsQuerySchema.parse({ status: "" }).status).toBeUndefined();
  });

  it("accepts the maximum page and page size", () => {
    expect(parse({ page: "10000", pageSize: "100" }).success).toBe(true);
  });

  it.each([
    ["an unsupported sort field", { sortBy: "salaryMin" }, "sortBy"],
    ["a sort field in the wrong case", { sortBy: "Company" }, "sortBy"],
    ["an invalid sort order", { sortOrder: "up" }, "sortOrder"],
    ["an unknown status", { status: "APPLIED,ACCEPTED" }, "status"],
    ["a lowercase status", { status: "applied" }, "status"],
    ["an unknown work arrangement", { workArrangement: "OFFICE" }, "workArrangement"],
    ["page size over 100", { pageSize: "101" }, "pageSize"],
    ["page size 0", { pageSize: "0" }, "pageSize"],
    ["page 0", { page: "0" }, "page"],
    ["page over 10,000", { page: "10001" }, "page"],
    ["a fractional page", { page: "1.5" }, "page"],
    ["a non-numeric page", { page: "abc" }, "page"],
    ["a search over 100 characters", { q: "x".repeat(101) }, "q"],
    ["a repeated page", { page: ["1", "2"] }, "page"],
    ["a repeated sort field", { sortBy: ["company", "appliedDate"] }, "sortBy"],
    ["a repeated search", { q: ["a", "b"] }, "q"],
    ["an unknown parameter", { sort: "company" }, null],
  ])("rejects %s", (_label, query, field) => {
    const result = parse(query);
    expect(result.success).toBe(false);
    if (field) expect(result.error?.issues.map((i) => i.path[0])).toContain(field);
  });
});

describe("jobIdSchema", () => {
  it("accepts a cuid and rejects anything else", () => {
    expect(jobIdSchema.safeParse("cmabc1234567890abcdefghij").success).toBe(true);
    for (const bad of ["1", "../etc", "CMABC1234567890ABCDEFGHIJ", "c" + "a".repeat(25)]) {
      expect(jobIdSchema.safeParse(bad).success).toBe(false);
    }
  });
});
