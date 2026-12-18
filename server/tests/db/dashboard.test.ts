import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { prisma } from "../../src/lib/prisma.js";
import { getDashboard } from "../../src/modules/dashboard/dashboard.service.js";
import { createUser, truncateAll } from "./helpers.js";

const PASSWORD = "correct horse battery staple";
// Friday 18 December 2026, midday in Berlin: this week runs Mon 14 to Fri 18 December.
const NOW = new Date("2026-12-18T11:00:00Z");
const TZ = "Europe/Berlin";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

type Row = Omit<Prisma.JobApplicationCreateManyInput, "userId">;
async function seed(userId: string, rows: Row[]) {
  await prisma.jobApplication.createMany({ data: rows.map((r) => ({ ...r, userId })) });
}
const job = (overrides: Partial<Row> = {}): Row => ({
  company: "Acme",
  jobTitle: "Engineer",
  ...overrides,
});

beforeEach(async () => {
  await truncateAll();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("dashboard statistics", () => {
  it("is all zeros for a user with no applications", async () => {
    const user = await createUser();
    expect(await getDashboard(user.id, NOW, TZ)).toEqual({
      stats: {
        total: 0,
        appliedThisWeek: 0,
        active: 0,
        byStatus: {
          SAVED: 0,
          APPLIED: 0,
          SCREENING: 0,
          INTERVIEW: 0,
          OFFER: 0,
          REJECTED: 0,
          WITHDRAWN: 0,
        },
        week: { start: "2026-12-14", end: "2026-12-18", timeZone: TZ },
      },
      recent: [],
    });
  });

  it("counts by status, with total and active from the same counts", async () => {
    const user = await createUser();
    await seed(user.id, [
      job({ status: "SAVED" }),
      job({ status: "SAVED" }),
      job({ status: "APPLIED" }),
      job({ status: "APPLIED" }),
      job({ status: "APPLIED" }),
      job({ status: "SCREENING" }),
      job({ status: "INTERVIEW" }),
      job({ status: "INTERVIEW" }),
      job({ status: "OFFER" }),
      job({ status: "REJECTED" }),
      job({ status: "REJECTED" }),
      job({ status: "WITHDRAWN" }),
    ]);
    const { stats } = await getDashboard(user.id, NOW, TZ);
    expect(stats.byStatus).toEqual({
      SAVED: 2,
      APPLIED: 3,
      SCREENING: 1,
      INTERVIEW: 2,
      OFFER: 1,
      REJECTED: 2,
      WITHDRAWN: 1,
    });
    expect(stats.total).toBe(12);
    expect(stats.active).toBe(7); // Applied 3 + Screening 1 + Interview 2 + Offer 1
  });

  it("counts applications dated Monday through today, whatever their status", async () => {
    const user = await createUser();
    await seed(user.id, [
      job({ appliedDate: day("2026-12-13"), status: "APPLIED" }), // last Sunday: no
      job({ appliedDate: day("2026-12-14"), status: "APPLIED" }), // Monday: yes
      job({ appliedDate: day("2026-12-16"), status: "REJECTED" }), // rejected since: still yes
      job({ appliedDate: day("2026-12-18"), status: "INTERVIEW" }), // today: yes
      job({ appliedDate: day("2026-12-19"), status: "APPLIED" }), // tomorrow (future): no
      job({ appliedDate: day("2026-12-21"), status: "APPLIED" }), // next Monday: no
      job({ appliedDate: null, status: "SAVED" }), // never applied: no
    ]);
    expect((await getDashboard(user.id, NOW, TZ)).stats.appliedThisWeek).toBe(3);
  });

  it("follows the user's time zone at the edge of a week", async () => {
    const user = await createUser();
    await seed(user.id, [
      job({ appliedDate: day("2026-12-20") }), // Sunday
      job({ appliedDate: day("2026-12-21") }), // Monday
    ]);
    const sundayNightUtc = new Date("2026-12-20T23:30:00Z"); // already Monday in Berlin
    expect((await getDashboard(user.id, sundayNightUtc, "UTC")).stats.appliedThisWeek).toBe(1);
    expect((await getDashboard(user.id, sundayNightUtc, TZ)).stats.appliedThisWeek).toBe(1);
    const { stats } = await getDashboard(user.id, sundayNightUtc, TZ);
    expect(stats.week).toMatchObject({ start: "2026-12-21", end: "2026-12-21" });
    const utc = await getDashboard(user.id, sundayNightUtc, "UTC");
    expect(utc.stats.week).toMatchObject({ start: "2026-12-14", end: "2026-12-20" });
  });

  it("never counts another user's applications", async () => {
    const alice = await createUser();
    const bob = await createUser();
    await seed(alice.id, [job({ status: "OFFER", appliedDate: day("2026-12-15") })]);
    await seed(bob.id, [
      job({ status: "OFFER", appliedDate: day("2026-12-15"), company: "Bob Co" }),
      job({ status: "INTERVIEW", appliedDate: day("2026-12-16"), company: "Bob Co" }),
      job({ status: "REJECTED", company: "Bob Co" }),
    ]);
    const { stats, recent } = await getDashboard(alice.id, NOW, TZ);
    expect(stats.total).toBe(1);
    expect(stats.appliedThisWeek).toBe(1);
    expect(stats.active).toBe(1);
    expect(stats.byStatus.INTERVIEW).toBe(0);
    expect(recent.map((r) => r.company)).toEqual(["Acme"]);
  });

  it("lists the five most recently added, newest first, ties by id", async () => {
    const user = await createUser();
    const at = (iso: string) => new Date(iso);
    await seed(user.id, [
      job({ company: "Oldest", createdAt: at("2026-12-01T10:00:00Z") }),
      job({ company: "Second", createdAt: at("2026-12-02T10:00:00Z") }),
      job({ company: "Third", createdAt: at("2026-12-03T10:00:00Z") }),
      job({ company: "Fourth", createdAt: at("2026-12-04T10:00:00Z") }),
      job({ company: "Tie A", createdAt: at("2026-12-05T10:00:00Z") }),
      job({
        company: "Newest",
        createdAt: at("2026-12-06T10:00:00Z"),
        appliedDate: day("2026-12-06"),
        status: "APPLIED",
      }),
      job({ company: "Tie B", createdAt: at("2026-12-05T10:00:00Z") }),
    ]);
    const { recent } = await getDashboard(user.id, NOW, TZ);
    expect(recent).toHaveLength(5);
    expect(recent[0]).toEqual({
      id: expect.stringMatching(/^c[a-z0-9]{24}$/) as unknown,
      company: "Newest",
      jobTitle: "Engineer",
      status: "APPLIED",
      appliedDate: "2026-12-06",
      createdAt: at("2026-12-06T10:00:00Z"),
    });
    const ties = recent.slice(1, 3);
    const tieIds = ties.map((r) => r.id);
    expect(tieIds).toEqual([...tieIds].sort().reverse()); // same createdAt: id descending
    expect(recent.map((r) => r.company).slice(3)).toEqual(["Fourth", "Third"]);
  });
});

describe("GET /api/dashboard/stats", () => {
  const app = createApp();

  /** Registers through a fresh app: each has its own registration rate limiter (5 an hour). */
  async function signUp(email: string) {
    const res = await request(createApp())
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

  it("returns the signed-in user's statistics, without user ids", async () => {
    const alice = await signUp("alice@example.com");
    const bob = await signUp("bob@example.com");
    const today = new Date().toISOString().slice(0, 10);
    await seed(alice.id, [
      job({ status: "APPLIED", appliedDate: day(today) }),
      job({ status: "SAVED" }),
    ]);
    await seed(bob.id, [job({ status: "OFFER" })]);

    const res = await request(app)
      .get("/api/dashboard/stats?tz=UTC")
      .set("Cookie", alice.cookie)
      .expect(200);
    const body = res.body as {
      stats: { total: number; active: number; appliedThisWeek: number; week: { timeZone: string } };
      recent: Record<string, unknown>[];
    };
    expect(body.stats).toMatchObject({ total: 2, active: 1, appliedThisWeek: 1 });
    expect(body.stats.week.timeZone).toBe("UTC");
    expect(body.recent).toHaveLength(2);
    for (const row of body.recent) {
      expect(Object.keys(row).sort()).toEqual(
        ["appliedDate", "company", "createdAt", "id", "jobTitle", "status"].sort(),
      );
    }
    expect(JSON.stringify(res.body)).not.toContain(alice.id);
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("defaults to UTC without a time zone", async () => {
    const { cookie } = await signUp("carol@example.com");
    const res = await request(app).get("/api/dashboard/stats").set("Cookie", cookie).expect(200);
    expect((res.body as { stats: { week: { timeZone: string } } }).stats.week.timeZone).toBe("UTC");
  });

  it.each([
    ["an unknown time zone", "?tz=Mars/Olympus_Mons"],
    ["a repeated time zone", "?tz=UTC&tz=Europe/Berlin"],
    ["an unknown parameter", "?tz=UTC&userId=someone"],
    ["an overlong time zone", `?tz=${"A".repeat(65)}`],
  ])("rejects %s with 400", async (_, query) => {
    const { cookie } = await signUp("dave@example.com");
    const res = await request(app).get(`/api/dashboard/stats${query}`).set("Cookie", cookie);
    expect(res.status).toBe(400);
    expect((res.body as { error: { code: string } }).error.code).toBe("VALIDATION_ERROR");
  });
});
