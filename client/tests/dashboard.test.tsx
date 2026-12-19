import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { share } from "../src/features/dashboard/StatusChart";
import { formatWeekStart } from "../src/features/dashboard/StatCards";
import { apiError, dashboardUrl, emptyDashboard, json, mockApi, signedIn } from "./support/fakeApi";
import type { ApiCall } from "./support/fakeApi";
import { makeJob } from "./support/jobs";
import { renderApp } from "./support/renderApp";

type Routes = Record<string, () => Response | Promise<Response>>;

const acme = {
  id: "cmjob000000000000000000a1",
  company: "Acme Robotics",
  jobTitle: "Frontend Engineer",
  status: "INTERVIEW",
  appliedDate: "2026-12-15",
  createdAt: "2026-12-15T09:00:00.000Z",
};
const bluefin = {
  id: "cmjob000000000000000000b2",
  company: "Bluefin",
  jobTitle: "Data Engineer",
  status: "SAVED",
  appliedDate: null,
  createdAt: "2026-12-14T09:00:00.000Z",
};

const dashboard = {
  stats: {
    total: 20,
    appliedThisWeek: 3,
    active: 11,
    byStatus: {
      SAVED: 4,
      APPLIED: 6,
      SCREENING: 2,
      INTERVIEW: 2,
      OFFER: 1,
      REJECTED: 5,
      WITHDRAWN: 0,
    },
    week: { start: "2026-12-14", end: "2026-12-18", timeZone: "Europe/Berlin" },
  },
  recent: [acme, bluefin],
};

function openDashboard(routes: Routes = {}) {
  const api = mockApi({ ...signedIn, [dashboardUrl]: () => json(200, dashboard), ...routes });
  return { ...api, ...renderApp("/dashboard") };
}

const dashboardCalls = (calls: ApiCall[]) =>
  calls.filter((c) => c.path.startsWith("/api/dashboard"));

/** The value and hint shown for a card, found by its label (the dt). */
function card(label: string) {
  const term = screen.getByText(label, { selector: "dt" });
  const values = [...(term.parentElement?.querySelectorAll("dd") ?? [])].map(
    (dd) => dd.textContent,
  );
  return values;
}

describe("dashboard", () => {
  it("asks for the statistics in the browser's time zone", async () => {
    const { calls } = openDashboard();
    await screen.findByText("Total applications");
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(dashboardCalls(calls).map((c) => c.path)).toEqual([
      `/api/dashboard/stats?tz=${encodeURIComponent(zone)}`,
    ]);
  });

  it("shows each statistic with what it counts", async () => {
    openDashboard();
    await screen.findByText("Total applications");
    expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    expect(card("Total applications")).toEqual(["20", "Every status"]);
    expect(card("Applied this week")).toEqual(["3", "Since Mon, Dec 14"]);
    expect(card("Active")).toEqual(["11", "Applied, screening, interview or offer"]);
    expect(card("Screening")).toEqual(["2", "In screening now"]);
    expect(card("Interviews")).toEqual(["2", "At the interview stage now"]);
    expect(card("Offers")).toEqual(["1", "Holding an offer now"]);
    expect(card("Rejections")).toEqual(["5", "Marked as rejected"]);
    expect(document.title).toBe("Dashboard · Claude AI Job Tracker");
  });

  it("shows the status distribution as a table, which is the chart's text alternative", async () => {
    openDashboard();
    const table = await screen.findByRole("table", { name: "Applications by status" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((th) => th.textContent),
    ).toEqual(["Status", "Applications", "Share"]);
    const rows = within(table)
      .getAllByRole("row")
      .slice(1)
      .map((row) => [...row.querySelectorAll("th, td")].map((c) => c.textContent));
    expect(rows).toEqual([
      ["Saved", "4", "20%"],
      ["Applied", "6", "30%"],
      ["Screening", "2", "10%"],
      ["Interview", "2", "10%"],
      ["Offer", "1", "5%"],
      ["Rejected", "5", "25%"],
      ["Withdrawn", "0", "0%"],
    ]);
    // The bars are decoration: hidden from assistive technology.
    for (const bar of table.querySelectorAll("[aria-hidden='true']")) {
      expect(bar.textContent).toBe("");
    }
    expect(screen.getByRole("region", { name: "Status distribution" })).toBeVisible();
  });

  it("lists recent applications with links to each", async () => {
    const { user, location } = openDashboard({
      [`GET /api/jobs/${acme.id}`]: () =>
        json(200, { job: makeJob({ ...acme, status: "INTERVIEW" }) }),
    });
    const recent = await screen.findByRole("region", { name: "Recent applications" });
    const items = within(recent).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Acme Robotics");
    expect(items[0]).toHaveTextContent("Frontend Engineer");
    expect(items[0]).toHaveTextContent("Applied Dec 15, 2026");
    expect(items[0]).toHaveTextContent("Interview");
    expect(items[1]).toHaveTextContent("Not applied yet");
    expect(items[1]).toHaveTextContent("Saved");
    expect(within(recent).getByRole("link", { name: "View all applications" })).toHaveAttribute(
      "href",
      "/applications",
    );

    await user.click(
      within(recent).getByRole("link", { name: "Acme Robotics, Frontend Engineer" }),
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Frontend Engineer" }),
    ).toBeVisible();
    expect(location()).toBe(`/applications/${acme.id}`);
  });

  it("shows a way to start instead of zeros when there are no applications", async () => {
    openDashboard({ [dashboardUrl]: () => json(200, emptyDashboard) });
    expect(
      await screen.findByRole("heading", { level: 2, name: "No applications yet" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Add application" })).toHaveAttribute(
      "href",
      "/applications/new",
    );
    expect(screen.queryByText("Total applications")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("announces loading", async () => {
    openDashboard({ [dashboardUrl]: () => new Promise<Response>(() => undefined) });
    expect(await screen.findByText("Loading your dashboard")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });

  it("shows an error with retry", async () => {
    let up = false;
    const { calls, user } = openDashboard({
      [dashboardUrl]: () =>
        up ? json(200, dashboard) : apiError(503, "SERVICE_UNAVAILABLE", "Database unavailable"),
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load your dashboard");
    expect(alert).not.toHaveTextContent("Database unavailable");
    expect(dashboardCalls(calls)).toHaveLength(3); // 1 + 2 retries for a server error

    up = true;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Total applications")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("treats a response in the wrong shape as an error", async () => {
    const { byStatus } = dashboard.stats;
    const missingStatus = { ...byStatus, WITHDRAWN: undefined };
    openDashboard({
      [dashboardUrl]: () =>
        json(200, { ...dashboard, stats: { ...dashboard.stats, byStatus: missingStatus } }),
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(/unexpected response/i);
    expect(screen.queryByText("Total applications")).not.toBeInTheDocument();
  });

  it("refreshes after an application is added", async () => {
    let total = 20;
    const created = makeJob({ company: "Cobalt", jobTitle: "Engineer" });
    const { calls, user } = openDashboard({
      [dashboardUrl]: () => json(200, { ...dashboard, stats: { ...dashboard.stats, total } }),
      "POST /api/jobs": () => {
        total = 21;
        return json(201, { job: created });
      },
    });
    await waitFor(() => {
      expect(card("Total applications")[0]).toBe("20");
    });

    await user.click(screen.getByRole("link", { name: "Applications" }));
    await screen.findByRole("heading", { level: 2, name: "No applications yet" });
    const [addLink] = screen.getAllByRole("link", { name: "Add application" });
    if (!addLink) throw new Error("Add application link not found");
    await user.click(addLink);
    await user.type(await screen.findByLabelText(/^Company/), "Cobalt");
    await user.type(screen.getByLabelText(/^Job title/), "Engineer");
    await user.click(screen.getByRole("button", { name: "Add application" }));
    await screen.findByRole("heading", { level: 1, name: "Engineer" });

    await user.click(screen.getByRole("link", { name: "Dashboard" }));
    await waitFor(() => {
      expect(card("Total applications")[0]).toBe("21");
    });
    expect(dashboardCalls(calls)).toHaveLength(2);
  });
});

describe("dashboard formatting", () => {
  it("rounds shares and never divides by zero", () => {
    expect(share(1, 3)).toBe(33);
    expect(share(2, 3)).toBe(67);
    expect(share(0, 0)).toBe(0);
    expect(share(5, 5)).toBe(100);
  });

  it("formats the week start as a calendar date", () => {
    expect(formatWeekStart("2026-12-14")).toBe("Mon, Dec 14");
    expect(formatWeekStart("2026-12-28")).toBe("Mon, Dec 28");
  });
});
