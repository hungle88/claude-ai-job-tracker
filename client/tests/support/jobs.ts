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

/**
 * The fake-API key for a list request, in the order the client sends parameters:
 * `listUrl(2)`, `listUrl(1, { q: "acme", status: "APPLIED,OFFER" })`, `listUrl(1, {}, 50)`.
 */
export function listUrl(page = 1, filters: Record<string, string> = {}, pageSize = 20) {
  const order = ["q", "status", "workArrangement", "sortBy", "sortOrder"];
  const parts = order
    .filter((key) => filters[key] !== undefined)
    .map((key) => `${key}=${encodeURIComponent(filters[key] ?? "").replace(/%2C/g, ",")}`);
  parts.push(`page=${String(page)}`, `pageSize=${String(pageSize)}`);
  return `GET /api/jobs?${parts.join("&")}`;
}

/** The fake-API key for one application: `jobUrl(id)`, `jobUrl(id, "PATCH")`. */
export const jobUrl = (id: string, method = "GET") => `${method} /api/jobs/${id}`;
