import type { Job, JobPage } from "../../src/features/applications/api";

let sequence = 0;

/** A valid job as the API returns it; ids are well-formed cuids (c + 24). */
export function makeJob(overrides: Partial<Job> = {}): Job {
  sequence += 1;
  return {
    id: `cmjob${String(sequence).padStart(20, "0")}`,
    company: "Acme Robotics",
    jobTitle: "Frontend Engineer",
    location: "Berlin, Germany",
    workArrangement: "HYBRID",
    salaryMin: 70000,
    salaryMax: 85000,
    salaryCurrency: "EUR",
    jobUrl: "https://jobs.example.com/acme/frontend",
    jobDescription: "Build the product UI.",
    status: "APPLIED",
    appliedDate: "2026-11-01",
    recruiterName: "Jordan Smith",
    recruiterEmail: "jordan@example.com",
    notes: null,
    createdAt: "2026-10-30T09:00:00.000Z",
    updatedAt: "2026-11-02T09:00:00.000Z",
    ...overrides,
  };
}

export function makePage(jobs: Job[], page = 1, total = jobs.length, pageSize = 20): JobPage {
  return { data: jobs, meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } };
}

export const listUrl = (page = 1) => `GET /api/jobs?page=${String(page)}&pageSize=20`;

/** The fake-API key for one application: `jobUrl(id)`, `jobUrl(id, "PATCH")`. */
export const jobUrl = (id: string, method = "GET") => `${method} /api/jobs/${id}`;
