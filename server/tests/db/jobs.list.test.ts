import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { prisma } from "../../src/lib/prisma.js";
import { truncateAll } from "./helpers.js";

const PASSWORD = "correct horse battery staple";

let app: ReturnType<typeof createApp>;
let aliceCookie: string;
let aliceId: string;
let bobId: string;

interface ListBody {
  data: { id: string; company: string; jobTitle: string; appliedDate: string | null }[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

async function signUp(email: string): Promise<{ cookie: string; id: string }> {
  const res = await request(app)
    .post("/api/auth/register")
    .send({ name: "Test", email, password: PASSWORD })
    .expect(201);
  const raw = res.headers["set-cookie"] as unknown;
  const header = (Array.isArray(raw) ? (raw as string[]) : []).find((h) =>
    h.startsWith("ct_session="),
  );
  return {
    cookie: header?.split(";")[0] ?? "",
    id: (res.body as { user: { id: string } }).user.id,
  };
}

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

async function seed(userId: string, rows: Omit<Prisma.JobApplicationCreateManyInput, "userId">[]) {
  await prisma.jobApplication.createMany({ data: rows.map((r) => ({ ...r, userId })) });
}

async function list(query = ""): Promise<{ status: number; body: ListBody }> {
  const res = await request(app).get(`/api/jobs${query}`).set("Cookie", aliceCookie);
  return { status: res.status, body: res.body as ListBody };
}

const companies = (body: ListBody) => body.data.map((j) => j.company);

beforeEach(async () => {
  await truncateAll();
  app = createApp();
  const alice = await signUp("alice@example.com");
  const bob = await signUp("bob@example.com");
  aliceCookie = alice.cookie;
  aliceId = alice.id;
  bobId = bob.id;

  await seed(aliceId, [
    {
      company: "Acme Robotics",
      jobTitle: "Frontend Engineer",
      status: "APPLIED",
      workArrangement: "REMOTE",
      appliedDate: day("2026-11-01"),
    },
    {
      company: "Bluefin",
      jobTitle: "Full-Stack Developer",
      status: "SCREENING",
      workArrangement: "HYBRID",
      appliedDate: day("2026-11-20"),
    },
    {
      company: "Cedar Health",
      jobTitle: "ACME Integrations Lead",
      status: "INTERVIEW",
      workArrangement: "ONSITE",
      appliedDate: day("2026-10-05"),
    },
    {
      company: "Delta 50% Off",
      jobTitle: "Engineer",
      status: "SAVED",
      workArrangement: "REMOTE",
      appliedDate: null,
    },
    {
      company: "Echo_Labs",
      jobTitle: "Engineer",
      status: "REJECTED",
      workArrangement: null,
      appliedDate: day("2026-09-15"),
    },
    {
      company: "Foxtrot",
      jobTitle: "Platform Engineer",
      status: "APPLIED",
      workArrangement: "REMOTE",
      appliedDate: day("2026-12-01"),
    },
  ]);
  // Bob's jobs match every filter below and must never appear for Alice.
  await seed(bobId, [
    {
      company: "Acme Robotics",
      jobTitle: "Frontend Engineer",
      status: "APPLIED",
      workArrangement: "REMOTE",
      appliedDate: day("2026-11-02"),
    },
    { company: "Bob 50% Co", jobTitle: "Engineer", status: "SAVED", workArrangement: "REMOTE" },
  ]);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("search", () => {
  it("matches company or job title, case-insensitively", async () => {
    const { body } = await list("?q=acme&sortBy=company");
    expect(companies(body)).toEqual(["Acme Robotics", "Cedar Health"]);
    expect(body.meta.total).toBe(2);
  });

  it("treats % and _ as literal characters", async () => {
    expect(companies((await list("?q=50%25")).body)).toEqual(["Delta 50% Off"]);
    expect(companies((await list("?q=o_l")).body)).toEqual(["Echo_Labs"]);
    expect(companies((await list("?q=%25")).body)).toEqual(["Delta 50% Off"]);
  });

  it("returns an empty page with total 0 when nothing matches", async () => {
    const { status, body } = await list("?q=nothing-matches-this");
    expect(status).toBe(200);
    expect(body).toEqual({ data: [], meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 } });
  });
});

describe("filters", () => {
  it("filters by one or more statuses", async () => {
    expect(companies((await list("?status=APPLIED&sortBy=company")).body)).toEqual([
      "Acme Robotics",
      "Foxtrot",
    ]);
    expect(companies((await list("?status=SCREENING,INTERVIEW&sortBy=company")).body)).toEqual([
      "Bluefin",
      "Cedar Health",
    ]);
  });

  it("filters by work arrangement", async () => {
    expect(companies((await list("?workArrangement=REMOTE&sortBy=company")).body)).toEqual([
      "Acme Robotics",
      "Delta 50% Off",
      "Foxtrot",
    ]);
  });

  it("combines search, status and work arrangement with AND", async () => {
    const { body } = await list(
      "?q=engineer&status=APPLIED,SAVED&workArrangement=REMOTE&sortBy=company",
    );
    expect(companies(body)).toEqual(["Acme Robotics", "Delta 50% Off", "Foxtrot"]);
    expect(body.meta.total).toBe(3);

    const narrower = await list("?q=platform&status=APPLIED&workArrangement=REMOTE");
    expect(companies(narrower.body)).toEqual(["Foxtrot"]);
  });
});

describe("sorting", () => {
  it("sorts by company A→Z by default and Z→A on request", async () => {
    const asc = companies((await list("?sortBy=company")).body);
    expect(asc).toEqual([
      "Acme Robotics",
      "Bluefin",
      "Cedar Health",
      "Delta 50% Off",
      "Echo_Labs",
      "Foxtrot",
    ]);
    expect(companies((await list("?sortBy=company&sortOrder=desc")).body)).toEqual(
      [...asc].reverse(),
    );
  });

  it("sorts by applied date, newest first by default, with undated jobs last either way", async () => {
    expect(companies((await list("?sortBy=appliedDate")).body)).toEqual([
      "Foxtrot",
      "Bluefin",
      "Acme Robotics",
      "Cedar Health",
      "Echo_Labs",
      "Delta 50% Off",
    ]);
    expect(companies((await list("?sortBy=appliedDate&sortOrder=asc")).body)).toEqual([
      "Echo_Labs",
      "Cedar Health",
      "Acme Robotics",
      "Bluefin",
      "Foxtrot",
      "Delta 50% Off",
    ]);
  });

  it("breaks ties by id so equal sort values keep a stable order", async () => {
    await seed(aliceId, [
      { company: "Same Co", jobTitle: "Role A" },
      { company: "Same Co", jobTitle: "Role B" },
      { company: "Same Co", jobTitle: "Role C" },
    ]);
    const first = (await list("?q=same%20co&sortBy=company")).body.data.map((j) => j.id);
    const again = (await list("?q=same%20co&sortBy=company")).body.data.map((j) => j.id);
    expect(first).toEqual([...first].sort());
    expect(again).toEqual(first);
  });
});

describe("pagination", () => {
  it("walks every page without repeats or gaps", async () => {
    const seen: string[] = [];
    for (let page = 1; page <= 3; page++) {
      const { body } = await list(`?sortBy=appliedDate&pageSize=2&page=${page}`);
      expect(body.meta).toEqual({ page, pageSize: 2, total: 6, totalPages: 3 });
      seen.push(...body.data.map((j) => j.id));
    }
    expect(seen).toHaveLength(6);
    expect(new Set(seen).size).toBe(6);
    const all = (await list("?sortBy=appliedDate&pageSize=100")).body.data.map((j) => j.id);
    expect(seen).toEqual(all);
  });

  it("paginates filtered results, reporting the filtered total", async () => {
    const { body } = await list("?workArrangement=REMOTE&sortBy=company&pageSize=2&page=2");
    expect(companies(body)).toEqual(["Foxtrot"]);
    expect(body.meta).toEqual({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
  });

  it("returns an empty page past the end, with the real total", async () => {
    const { status, body } = await list("?page=50&pageSize=5");
    expect(status).toBe(200);
    expect(body.data).toEqual([]);
    expect(body.meta).toEqual({ page: 50, pageSize: 5, total: 6, totalPages: 2 });
  });
});

describe("scoping", () => {
  it("never includes another user's jobs, whatever the filters", async () => {
    const { body } = await list("?q=50%25&status=SAVED&workArrangement=REMOTE&pageSize=100");
    expect(companies(body)).toEqual(["Delta 50% Off"]);
    const everything = await list("?pageSize=100");
    expect(everything.body.meta.total).toBe(6);
    expect(await prisma.jobApplication.count({ where: { userId: bobId } })).toBe(2);
  });
});

describe("invalid parameters", () => {
  it.each([
    "?sortBy=salaryMin",
    "?sortOrder=sideways",
    "?status=ACCEPTED",
    "?workArrangement=OFFICE",
    "?pageSize=101",
    "?page=0",
    "?page=10001",
    "?page=abc",
    "?page=1&page=2",
    `?q=${"x".repeat(101)}`,
    "?sort=company",
  ])("rejects %s with 400 and field details", async (query) => {
    const res = await request(app).get(`/api/jobs${query}`).set("Cookie", aliceCookie);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      error: { code: "VALIDATION_ERROR", message: "Invalid request" },
    });
  });

  it("requires a session", async () => {
    const res = await request(app).get("/api/jobs?q=acme");
    expect(res.status).toBe(401);
  });
});
