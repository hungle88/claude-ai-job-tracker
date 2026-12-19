import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, json, mockApi, signedIn } from "./support/fakeApi";
import { listUrl, makeJob, makePage } from "./support/jobs";
import { renderApp } from "./support/renderApp";

const acme = makeJob({
  company: "Acme Robotics",
  jobTitle: "Frontend Engineer",
  location: "Berlin, Germany",
  workArrangement: "HYBRID",
  status: "INTERVIEW",
  appliedDate: "2026-11-01",
  salaryMin: 70000,
  salaryMax: 85000,
  salaryCurrency: "EUR",
});
const bluefin = makeJob({
  company: "Bluefin",
  jobTitle: "Full-Stack Developer",
  location: null,
  workArrangement: null,
  status: "SAVED",
  appliedDate: null,
  salaryMin: null,
  salaryMax: null,
  salaryCurrency: null,
});

function withJobs(routes: Record<string, () => Response | Promise<Response>>) {
  return mockApi({ ...signedIn, ...routes });
}

const table = () => screen.getByRole("table", { name: /^Job applications/ });
const rowFor = (company: string) =>
  within(table())
    .getAllByRole("row")
    .find((row) => within(row).queryByRole("rowheader", { name: company }));

describe("applications table", () => {
  it("shows each application in a captioned table with the requested columns", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([acme, bluefin])) });
    renderApp("/applications");

    expect(
      await screen.findByRole("table", { name: "Job applications, page 1 of 1" }),
    ).toBeVisible();
    expect(
      within(table())
        .getAllByRole("columnheader")
        .map((th) => th.textContent),
    ).toEqual([
      "Company",
      "Job title",
      "Location",
      "Work arrangement",
      "Status",
      "Applied",
      "Salary",
      "Actions",
    ]);
    expect(screen.getByText("2 applications")).toBeVisible();
    expect(document.title).toBe("Applications · Claude AI Job Tracker");
  });

  it("formats every column", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([acme])) });
    renderApp("/applications");
    await screen.findByRole("table");
    const row = rowFor("Acme Robotics");
    if (!row) throw new Error("row not found");
    const cells = within(row)
      .getAllByRole("cell")
      .map((cell) => cell.textContent);
    expect(cells.slice(0, 6)).toEqual([
      "Frontend Engineer",
      "Berlin, Germany",
      "Hybrid",
      "Interview",
      "Nov 1, 2026",
      "€70,000 – €85,000",
    ]);
    expect(within(row).getByText("Nov 1, 2026").closest("time")).toHaveAttribute(
      "datetime",
      "2026-11-01",
    );
    expect(screen.getByText("1 application")).toBeVisible();
  });

  it("says what is missing instead of leaving blanks", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([bluefin])) });
    renderApp("/applications");
    await screen.findByRole("table");
    const row = rowFor("Bluefin");
    if (!row) throw new Error("row not found");
    const cells = within(row).getAllByRole("cell");
    expect(cells[1]).toHaveTextContent("—Not set"); // location: dash shown, words read
    expect(within(cells[1] as HTMLElement).getByText("—")).toHaveAttribute("aria-hidden", "true");
    expect(cells[2]).toHaveTextContent("Not set");
    expect(cells[3]).toHaveTextContent("Saved");
    expect(cells[4]).toHaveTextContent("Not applied yet");
    expect(cells[5]).toHaveTextContent("Not set");
  });

  it.each([
    ["SAVED", "Saved"],
    ["APPLIED", "Applied"],
    ["SCREENING", "Screening"],
    ["INTERVIEW", "Interview"],
    ["OFFER", "Offer"],
    ["REJECTED", "Rejected"],
    ["WITHDRAWN", "Withdrawn"],
  ] as const)("shows %s as a readable badge (%s)", async (status, label) => {
    withJobs({ [listUrl()]: () => json(200, makePage([makeJob({ status, company: "Co" })])) });
    renderApp("/applications");
    await screen.findByRole("table");
    const row = rowFor("Co");
    if (!row) throw new Error("row not found");
    expect(within(row).getAllByRole("cell")[3]).toHaveTextContent(label);
  });

  it("links to each application's details and edit page, with specific names", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([acme, bluefin])) });
    renderApp("/applications");
    await screen.findByRole("table");

    expect(screen.getByRole("link", { name: "Acme Robotics" })).toHaveAttribute(
      "href",
      `/applications/${acme.id}`,
    );
    expect(
      screen.getByRole("link", { name: "View Acme Robotics, Frontend Engineer" }),
    ).toHaveAttribute("href", `/applications/${acme.id}`);
    expect(
      screen.getByRole("link", { name: "Edit Bluefin, Full-Stack Developer" }),
    ).toHaveAttribute("href", `/applications/${bluefin.id}/edit`);
  });

  it("opens the details page from the company link", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([acme])) });
    const { user, location } = renderApp("/applications");
    await user.click(await screen.findByRole("link", { name: "Acme Robotics" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Application details" }),
    ).toBeVisible();
    expect(location()).toBe(`/applications/${acme.id}`);
  });

  it("opens the edit page from the keyboard", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([acme])) });
    const { user, location } = renderApp("/applications");
    const edit = await screen.findByRole("link", { name: "Edit Acme Robotics, Frontend Engineer" });
    edit.focus();
    await user.keyboard("{Enter}");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Edit application" }),
    ).toBeVisible();
    expect(location()).toBe(`/applications/${acme.id}/edit`);
  });

  it("makes the table region focusable so it can be scrolled by keyboard", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([acme])) });
    renderApp("/applications");
    const region = await screen.findByRole("region", { name: "Job applications, page 1 of 1" });
    expect(region).toHaveAttribute("tabindex", "0");
  });

  it("has an Add application button that goes to the form", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([acme])) });
    const { user, location } = renderApp("/applications");
    await screen.findByRole("table");
    await user.click(screen.getByRole("link", { name: "Add application" }));
    expect(await screen.findByRole("heading", { level: 1, name: "New application" })).toBeVisible();
    expect(location()).toBe("/applications/new");
  });
});

describe("loading, empty and error states", () => {
  it("shows a skeleton and announces loading", async () => {
    let answer: (response: Response) => void = () => undefined;
    withJobs({
      [listUrl()]: () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    renderApp("/applications");
    // (The session check announces itself first; wait for the list's own message.)
    expect(await screen.findByText("Loading applications")).toHaveAttribute("role", "status");
    expect(screen.queryByRole("table")).not.toBeInTheDocument(); // the skeleton is hidden from AT
    expect(screen.getByRole("link", { name: "Add application" })).toBeVisible();

    answer(json(200, makePage([acme])));
    expect(await screen.findByRole("table")).toBeVisible();
    expect(screen.queryByText("Loading applications")).not.toBeInTheDocument();
  });

  it("shows an empty state with the way to add the first application", async () => {
    withJobs({}); // signedIn answers with no applications
    renderApp("/applications");
    const heading = await screen.findByRole("heading", { level: 2, name: "No applications yet" });
    expect(heading).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Add application" })).toHaveLength(2);
    expect(screen.getByText("0 applications")).toBeVisible();
  });

  it("shows the error and retries on request", async () => {
    let up = false;
    const { calls } = withJobs({
      [listUrl()]: () =>
        up
          ? json(200, makePage([acme]))
          : apiError(503, "SERVICE_UNAVAILABLE", "Database unavailable"),
    });
    const { user } = renderApp("/applications");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load your applications");
    expect(alert).toHaveTextContent("Something went wrong on our side");
    expect(alert).not.toHaveTextContent("Database unavailable");
    expect(calls.filter((c) => c.path.startsWith("/api/jobs"))).toHaveLength(3); // 1 + 2 retries

    up = true;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("table")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("explains a network failure", async () => {
    withJobs({ [listUrl()]: () => Promise.reject(new TypeError("Failed to fetch")) });
    renderApp("/applications");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/unable to reach the server/i);
    expect(within(alert).getByRole("button", { name: "Try again" })).toBeVisible();
  });

  it("treats a response in the wrong shape as an error, not a broken table", async () => {
    withJobs({ [listUrl()]: () => json(200, { data: [{ id: 1 }], meta: {} }) });
    renderApp("/applications");
    expect(await screen.findByRole("alert")).toHaveTextContent(/unexpected response/i);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("does not retry a 4xx error", async () => {
    const { calls } = withJobs({
      [listUrl()]: () => apiError(400, "VALIDATION_ERROR", "Invalid request"),
    });
    renderApp("/applications");
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid request");
    expect(calls.filter((c) => c.path.startsWith("/api/jobs"))).toHaveLength(1);
  });
});

describe("pagination", () => {
  const pageOne = Array.from({ length: 20 }, (_, i) =>
    makeJob({ company: `Company ${String(i + 1)}` }),
  );
  const pageTwo = [makeJob({ company: "Company 21" }), makeJob({ company: "Company 22" })];

  it("links to the other pages and loads one from the URL", async () => {
    withJobs({
      [listUrl(1)]: () => json(200, makePage(pageOne, 1, 22)),
      [listUrl(2)]: () => json(200, makePage(pageTwo, 2, 22)),
    });
    const { user, location } = renderApp("/applications");
    await screen.findByRole("table", { name: "Job applications, page 1 of 2" });
    expect(screen.getByText("22 applications")).toBeVisible();

    const nav = screen.getByRole("navigation", { name: "Applications pages" });
    expect(within(nav).getByRole("link", { name: "Page 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await user.click(within(nav).getByRole("link", { name: "Next" }));

    expect(
      await screen.findByRole("table", { name: "Job applications, page 2 of 2" }),
    ).toBeVisible();
    expect(location()).toBe("/applications?page=2");
    expect(screen.getByRole("rowheader", { name: "Company 21" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "/applications");
  });

  it("keeps the current rows, marked busy, while the next page loads", async () => {
    let answer: (response: Response) => void = () => undefined;
    withJobs({
      [listUrl(1)]: () => json(200, makePage(pageOne, 1, 22)),
      [listUrl(2)]: () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    const { user } = renderApp("/applications");
    await screen.findByRole("table", { name: "Job applications, page 1 of 2" });
    await user.click(screen.getByRole("link", { name: "Next" }));

    await waitFor(() => {
      expect(table()).toHaveAttribute("aria-busy", "true");
    });
    expect(screen.getByRole("rowheader", { name: "Company 1" })).toBeVisible();

    answer(json(200, makePage(pageTwo, 2, 22)));
    expect(await screen.findByRole("rowheader", { name: "Company 21" })).toBeVisible();
    expect(table()).not.toHaveAttribute("aria-busy");
  });

  it("opens the page in the URL directly", async () => {
    const { calls } = withJobs({ [listUrl(2)]: () => json(200, makePage(pageTwo, 2, 22)) });
    renderApp("/applications?page=2");
    expect(await screen.findByRole("rowheader", { name: "Company 22" })).toBeVisible();
    expect(calls.map((c) => c.path)).toContain("/api/jobs?page=2&pageSize=20");
  });

  it.each(["/applications?page=abc", "/applications?page=0", "/applications?page=-1"])(
    "treats %s as page 1",
    async (path) => {
      const { calls } = withJobs({ [listUrl(1)]: () => json(200, makePage([acme])) });
      renderApp(path);
      await screen.findByRole("table");
      expect(calls.map((c) => c.path)).toContain("/api/jobs?page=1&pageSize=20");
    },
  );

  it("offers the last page when the URL is past the end", async () => {
    withJobs({ [listUrl(9)]: () => json(200, makePage([], 9, 22)) });
    const { user, location } = renderApp("/applications?page=9");
    expect(
      await screen.findByRole("heading", { name: "There are no applications on this page" }),
    ).toBeVisible();
    await user.click(screen.getByRole("link", { name: "Go to the last page" }));
    expect(location()).toBe("/applications?page=2");
  });

  it("hides pagination when everything fits on one page", async () => {
    withJobs({ [listUrl()]: () => json(200, makePage([acme])) });
    renderApp("/applications");
    await screen.findByRole("table");
    expect(
      screen.queryByRole("navigation", { name: "Applications pages" }),
    ).not.toBeInTheDocument();
  });
});
