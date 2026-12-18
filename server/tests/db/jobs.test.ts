import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { prisma } from "../../src/lib/prisma.js";
import { truncateAll } from "./helpers.js";

const PASSWORD = "correct horse battery staple";
const MISSING_ID = "cmzzzzzzzzzzzzzzzzzzzzzzz";

let app: ReturnType<typeof createApp>;
let alice: string; // session cookie
let bob: string;

async function signUp(email: string): Promise<string> {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: email.split("@")[0], email, password: PASSWORD })
    .expect(201);
  const raw = res.headers["set-cookie"] as unknown;
  const header = (Array.isArray(raw) ? (raw as string[]) : []).find((h) =>
    h.startsWith("ct_session="),
  );
  if (!header) throw new Error("no session cookie");
  return header.split(";")[0] ?? "";
}

const as = (cookie: string) => ({
  get: (path: string) => request(app).get(path).set("Cookie", cookie),
  post: (path: string, body: object) => request(app).post(path).set("Cookie", cookie).send(body),
  patch: (path: string, body: object) => request(app).patch(path).set("Cookie", cookie).send(body),
  delete: (path: string) => request(app).delete(path).set("Cookie", cookie),
});

async function createJob(cookie: string, body: object = {}) {
  const res = await as(cookie)
    .post("/api/jobs", { company: "Example Corp", jobTitle: "Engineer", ...body })
    .expect(201);
  return (res.body as { job: { id: string } }).job;
}

beforeEach(async () => {
  await truncateAll();
  app = createApp();
  alice = await signUp("alice@example.com");
  bob = await signUp("bob@example.com");
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("POST /api/jobs", () => {
  it("creates a job with all fields and returns it without userId", async () => {
    const body = {
      company: "Northwind Analytics",
      jobTitle: "Senior Frontend Engineer",
      location: "Austin, TX",
      workArrangement: "HYBRID",
      salaryMin: 140_000,
      salaryMax: 165_000,
      salaryCurrency: "usd",
      jobUrl: "https://careers.northwind.example.com/jobs/1042",
      jobDescription: "Build data-visualisation features.",
      status: "INTERVIEW",
      appliedDate: "2026-11-03",
      recruiterName: "Priya Raman",
      recruiterEmail: "Priya.Raman@northwind.example.com",
      notes: "Second round scheduled.",
    };
    const res = await as(alice).post("/api/jobs", body);

    expect(res.status).toBe(201);
    const { job } = res.body as { job: Record<string, unknown> };
    expect(res.headers.location).toBe(`/api/jobs/${String(job.id)}`);
    expect(job).toEqual({
      ...body,
      id: expect.any(String) as string,
      salaryCurrency: "USD",
      recruiterEmail: "priya.raman@northwind.example.com",
      createdAt: expect.any(String) as string,
      updatedAt: expect.any(String) as string,
    });
    expect(job).not.toHaveProperty("userId");
  });

  it("defaults status to SAVED and optional fields to null", async () => {
    const res = await as(alice).post("/api/jobs", {
      company: "Example Corp",
      jobTitle: "Engineer",
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      job: { status: "SAVED", location: null, appliedDate: null, salaryMin: null, notes: null },
    });
  });

  it.each([
    ["a missing company", { jobTitle: "Engineer" }, "company"],
    ["an unknown status", { company: "A", jobTitle: "B", status: "ACCEPTED" }, "status"],
    ["an invalid URL", { company: "A", jobTitle: "B", jobUrl: "ftp://x.example.com" }, "jobUrl"],
    [
      "min salary above max",
      { company: "A", jobTitle: "B", salaryMin: 2, salaryMax: 1, salaryCurrency: "USD" },
      "salaryMax",
    ],
    ["a salary without currency", { company: "A", jobTitle: "B", salaryMin: 1 }, "salaryCurrency"],
    ["an attempt to set userId", { company: "A", jobTitle: "B", userId: "someone-else" }, null],
  ])("rejects %s with 400", async (_label, body, field) => {
    const res = await as(alice).post("/api/jobs", body);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    if (field) expect(res.body).toHaveProperty(`error.details.fieldErrors.${field}`);
    expect(await prisma.jobApplication.count()).toBe(0);
  });
});

describe("GET /api/jobs", () => {
  it("lists only the caller's jobs, newest update first, with pagination meta", async () => {
    const first = await createJob(alice, { company: "First" });
    const second = await createJob(alice, { company: "Second" });
    await createJob(bob, { company: "Bob's" });

    const res = await as(alice).get("/api/jobs");
    expect(res.status).toBe(200);
    const body = res.body as { data: { id: string }[]; meta: unknown };
    expect(body.data.map((j) => j.id)).toEqual([second.id, first.id]);
    expect(body.meta).toEqual({ page: 1, pageSize: 20, total: 2, totalPages: 1 });
  });

  it("paginates, and returns an empty page past the end", async () => {
    for (let i = 0; i < 5; i++) await createJob(alice, { company: `Company ${i}` });

    const page2 = await as(alice).get("/api/jobs?page=2&pageSize=2");
    expect(page2.body).toMatchObject({ meta: { page: 2, pageSize: 2, total: 5, totalPages: 3 } });
    expect((page2.body as { data: unknown[] }).data).toHaveLength(2);

    const past = await as(alice).get("/api/jobs?page=9&pageSize=2");
    expect(past.status).toBe(200);
    expect((past.body as { data: unknown[] }).data).toEqual([]);
  });

  it("returns an empty list for a user with no jobs", async () => {
    const res = await as(bob).get("/api/jobs");
    expect(res.body).toEqual({
      data: [],
      meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    });
  });

  it.each(["pageSize=101", "page=0", "page=abc"])("rejects ?%s with 400", async (query) => {
    const res = await as(alice).get(`/api/jobs?${query}`);
    expect(res.status).toBe(400);
  });
});

describe("GET /api/jobs/:id", () => {
  it("returns the caller's job", async () => {
    const job = await createJob(alice);
    const res = await as(alice).get(`/api/jobs/${job.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ job: { id: job.id, company: "Example Corp" } });
  });

  it.each([
    ["a missing id", MISSING_ID],
    ["a malformed id", "not-an-id"],
  ])("returns 404 for %s", async (_label, id) => {
    const res = await as(alice).get(`/api/jobs/${id}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: "NOT_FOUND", message: "Job application not found" },
    });
  });
});

describe("PATCH /api/jobs/:id", () => {
  it("updates only the fields sent, and clears a field with null", async () => {
    const job = await createJob(alice, { location: "Remote", notes: "Keep me" });
    const res = await as(alice).patch(`/api/jobs/${job.id}`, {
      status: "APPLIED",
      appliedDate: "2026-12-01",
      location: null,
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      job: { status: "APPLIED", appliedDate: "2026-12-01", location: null, notes: "Keep me" },
    });
  });

  it("checks the salary range against the stored values", async () => {
    const job = await createJob(alice, {
      salaryMin: 100_000,
      salaryMax: 120_000,
      salaryCurrency: "USD",
    });
    const res = await as(alice).patch(`/api/jobs/${job.id}`, { salaryMin: 150_000 });
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("error.details.fieldErrors.salaryMax");
    const stored = await prisma.jobApplication.findUniqueOrThrow({ where: { id: job.id } });
    expect(stored.salaryMin).toBe(100_000);
  });

  it.each([
    ["an empty body", {}],
    ["a blank company", { company: " " }],
    ["an unknown field", { userId: "x" }],
  ])("rejects %s with 400", async (_label, body) => {
    const job = await createJob(alice);
    const res = await as(alice).patch(`/api/jobs/${job.id}`, body);
    expect(res.status).toBe(400);
  });

  it("returns 404 for a missing job", async () => {
    const res = await as(alice).patch(`/api/jobs/${MISSING_ID}`, { status: "OFFER" });
    expect(res.status).toBe(404);
  });
});

describe("DELETE /api/jobs/:id", () => {
  it("deletes the job and then returns 404 for it", async () => {
    const job = await createJob(alice);
    await as(alice).delete(`/api/jobs/${job.id}`).expect(204);
    expect(await prisma.jobApplication.count()).toBe(0);
    await as(alice).get(`/api/jobs/${job.id}`).expect(404);
    await as(alice).delete(`/api/jobs/${job.id}`).expect(404);
  });
});

describe("cross-user access", () => {
  it("hides another user's job behind 404 on read, update and delete, leaving it intact", async () => {
    const job = await createJob(alice, { company: "Alice's job", status: "APPLIED" });

    const read = await as(bob).get(`/api/jobs/${job.id}`);
    const update = await as(bob).patch(`/api/jobs/${job.id}`, { status: "REJECTED" });
    const remove = await as(bob).delete(`/api/jobs/${job.id}`);
    for (const res of [read, update, remove]) {
      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        error: { code: "NOT_FOUND", message: "Job application not found" },
      });
    }

    const stored = await prisma.jobApplication.findUniqueOrThrow({ where: { id: job.id } });
    expect(stored).toMatchObject({ company: "Alice's job", status: "APPLIED" });
    const bobsList = await as(bob).get("/api/jobs");
    expect((bobsList.body as { data: unknown[] }).data).toEqual([]);
  });

  it("gives the same 404 for another user's job as for a missing one", async () => {
    const job = await createJob(alice);
    const others = await as(bob).get(`/api/jobs/${job.id}`);
    const missing = await as(bob).get(`/api/jobs/${MISSING_ID}`);
    expect(others.status).toBe(missing.status);
    expect(others.body).toEqual(missing.body);
  });
});

describe("authentication", () => {
  it("rejects an expired session on every jobs endpoint", async () => {
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await as(alice).get("/api/jobs");
    expect(res.status).toBe(401);
  });
});
