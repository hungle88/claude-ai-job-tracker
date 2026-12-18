import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { isTimeZone } from "../src/modules/dashboard/dashboard.schemas.js";
import { currentWeek } from "../src/modules/dashboard/dashboard.service.js";

vi.mock("../src/lib/prisma.js", () => ({
  prisma: new Proxy(
    {},
    {
      get: () => {
        throw new Error("database must not be touched without a session");
      },
    },
  ),
}));

const { createApp } = await import("../src/app.js");
const app = createApp();

describe("currentWeek", () => {
  const at = (iso: string, timeZone = "UTC") => currentWeek(new Date(iso), timeZone);

  it("runs from Monday to today", () => {
    // Friday 18 December 2026
    expect(at("2026-12-18T12:00:00Z")).toEqual({
      start: "2026-12-14",
      end: "2026-12-18",
      timeZone: "UTC",
    });
  });

  it("is a single day on Monday and a full week on Sunday", () => {
    expect(at("2026-12-14T00:00:00Z")).toMatchObject({ start: "2026-12-14", end: "2026-12-14" });
    expect(at("2026-12-20T23:59:59Z")).toMatchObject({ start: "2026-12-14", end: "2026-12-20" });
  });

  it("uses the user's date, not UTC's", () => {
    // Sunday 23:30 UTC is already Monday 00:30 in Berlin: a new week has begun there.
    expect(at("2026-12-20T23:30:00Z", "Europe/Berlin")).toEqual({
      start: "2026-12-21",
      end: "2026-12-21",
      timeZone: "Europe/Berlin",
    });
    // Monday 05:00 UTC is still Sunday evening in Los Angeles: last week is still running.
    expect(at("2026-12-21T05:00:00Z", "America/Los_Angeles")).toMatchObject({
      start: "2026-12-14",
      end: "2026-12-20",
    });
    // Across the date line.
    expect(at("2026-12-20T11:00:00Z", "Pacific/Kiritimati")).toMatchObject({
      start: "2026-12-21",
      end: "2026-12-21",
    });
  });

  it("crosses month and year boundaries", () => {
    // Friday 1 January 2027: the week began on Monday 28 December 2026.
    expect(at("2027-01-01T10:00:00Z")).toMatchObject({ start: "2026-12-28", end: "2027-01-01" });
    // Sunday 1 March 2026.
    expect(at("2026-03-01T10:00:00Z")).toMatchObject({ start: "2026-02-23", end: "2026-03-01" });
  });

  it("is unaffected by a daylight-saving change during the week", () => {
    // Europe moved its clocks on Sunday 29 March 2026.
    expect(at("2026-03-29T21:30:00Z", "Europe/Berlin")).toMatchObject({
      start: "2026-03-23",
      end: "2026-03-29",
    });
  });

  it("reports the canonical zone name", () => {
    expect(at("2026-12-18T12:00:00Z", "utc").timeZone).toBe("UTC");
  });
});

describe("isTimeZone", () => {
  it.each(["UTC", "Europe/Berlin", "America/Argentina/Buenos_Aires", "Asia/Kolkata"])(
    "accepts %s",
    (zone) => {
      expect(isTimeZone(zone)).toBe(true);
    },
  );

  it.each(["Mars/Olympus_Mons", "", "Europe/Berlin; DROP TABLE"])("rejects %j", (zone) => {
    expect(isTimeZone(zone)).toBe(false);
  });
});

describe("GET /api/dashboard/stats without a session", () => {
  it("returns 401 before touching the database", async () => {
    const res = await request(app).get("/api/dashboard/stats?tz=Europe/Berlin");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: "UNAUTHORIZED", message: "Authentication required" },
    });
  });

  it("is not reachable at other paths", async () => {
    const res = await request(app).get("/api/dashboard");
    expect(res.status).toBe(401); // the whole router is behind requireAuth
  });
});
