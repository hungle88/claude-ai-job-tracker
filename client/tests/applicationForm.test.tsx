import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, json, mockApi, signedIn } from "./support/fakeApi";
import type { ApiCall } from "./support/fakeApi";
import { jobUrl, listUrl, makeJob, makePage } from "./support/jobs";
import { renderApp } from "./support/renderApp";

type Routes = Record<string, () => Response | Promise<Response>>;
const withApi = (routes: Routes) => mockApi({ ...signedIn, ...routes });

const field = (label: string | RegExp) => screen.getByLabelText(label);
const posts = (calls: ApiCall[]) =>
  calls.filter((c) => c.method === "POST" && c.path === "/api/jobs");

/** Resolves a request later, to observe the pending state. */
function deferred() {
  let resolve: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe("new application", () => {
  const created = makeJob({ company: "Acme Robotics", jobTitle: "Frontend Engineer" });

  async function openForm(routes: Routes = {}) {
    const api = withApi(routes);
    const app = renderApp("/applications/new");
    await screen.findByRole("heading", { level: 1, name: "New application" });
    return { ...api, ...app };
  }

  it("labels every field and marks the required ones", async () => {
    await openForm();
    for (const label of [
      "Location",
      "Work arrangement",
      "Job posting URL",
      "Status",
      "Application date",
      "Minimum",
      "Maximum",
      "Currency",
      "Recruiter name",
      "Recruiter email",
      "Job description",
      "Notes",
    ]) {
      expect(field(label)).not.toBeRequired();
    }
    expect(field(/^Company/)).toBeRequired();
    expect(field(/^Job title/)).toBeRequired();
    expect(field("Status")).toHaveValue("SAVED");
    expect(screen.getByRole("group", { name: "Salary" })).toBeVisible();
    expect(field("Currency")).toHaveAccessibleDescription("3-letter code, e.g. USD");
  });

  it("creates a minimal application, sending nulls for empty fields", async () => {
    const { calls, user, location } = await openForm({
      "POST /api/jobs": () => json(201, { job: created }),
    });
    await user.type(field(/^Company/), "  Acme Robotics ");
    await user.type(field(/^Job title/), "Frontend Engineer");
    await user.click(screen.getByRole("button", { name: "Add application" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Frontend Engineer" }),
    ).toBeVisible();
    expect(location()).toBe(`/applications/${created.id}`);
    expect(posts(calls)[0]?.body).toEqual({
      company: "Acme Robotics",
      jobTitle: "Frontend Engineer",
      location: null,
      workArrangement: null,
      jobUrl: null,
      status: "SAVED",
      appliedDate: null,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      recruiterName: null,
      recruiterEmail: null,
      jobDescription: null,
      notes: null,
    });
    expect(screen.getByRole("status")).toHaveTextContent("Application added.");
    // The details page uses the saved record: no extra request.
    expect(calls.filter((c) => c.path === `/api/jobs/${created.id}`)).toHaveLength(0);
  });

  it("sends every field, converted for the API", async () => {
    const { calls, user } = await openForm({ "POST /api/jobs": () => json(201, { job: created }) });
    await user.type(field(/^Company/), "Acme Robotics");
    await user.type(field(/^Job title/), "Frontend Engineer");
    await user.type(field("Location"), "Berlin");
    await user.selectOptions(field("Work arrangement"), "Remote");
    await user.type(field("Job posting URL"), "https://jobs.example.com/1");
    await user.selectOptions(field("Status"), "Applied");
    await user.type(field("Application date"), "2026-11-01");
    await user.type(field("Minimum"), "120,000");
    await user.type(field("Maximum"), "150000");
    await user.type(field("Currency"), "usd");
    await user.type(field("Recruiter name"), "Jordan Smith");
    await user.type(field("Recruiter email"), "Jordan@Example.com");
    await user.type(field("Job description"), "Line one{Enter}Line two");
    await user.type(field("Notes"), "Referred by Sam");
    await user.click(screen.getByRole("button", { name: "Add application" }));

    await screen.findByRole("heading", { level: 1, name: "Frontend Engineer" });
    expect(posts(calls)[0]?.body).toEqual({
      company: "Acme Robotics",
      jobTitle: "Frontend Engineer",
      location: "Berlin",
      workArrangement: "REMOTE",
      jobUrl: "https://jobs.example.com/1",
      status: "APPLIED",
      appliedDate: "2026-11-01",
      salaryMin: 120000,
      salaryMax: 150000,
      salaryCurrency: "USD",
      recruiterName: "Jordan Smith",
      recruiterEmail: "jordan@example.com",
      jobDescription: "Line one\nLine two",
      notes: "Referred by Sam",
    });
  });

  it("reloads the list after adding", async () => {
    let listed = [makeJob({ company: "Older Co" })];
    const { calls } = withApi({
      [listUrl()]: () => json(200, makePage(listed)),
      "POST /api/jobs": () => {
        listed = [created, ...listed];
        return json(201, { job: created });
      },
    });
    const { user } = renderApp("/applications");
    await screen.findByRole("rowheader", { name: "Older Co" });
    await user.click(screen.getByRole("link", { name: "Add application" }));
    await user.type(await screen.findByLabelText(/^Company/), "Acme Robotics");
    await user.type(field(/^Job title/), "Frontend Engineer");
    await user.click(screen.getByRole("button", { name: "Add application" }));
    await screen.findByRole("heading", { level: 1, name: "Frontend Engineer" });

    await user.click(screen.getByRole("link", { name: "Applications", current: false }));
    expect(await screen.findByRole("rowheader", { name: "Acme Robotics" })).toBeVisible();
    expect(calls.filter((c) => c.path === "/api/jobs?page=1&pageSize=20")).toHaveLength(2);
  });

  it("shows validation errors on their fields, focuses the first, and sends nothing", async () => {
    const { calls, user } = await openForm();
    await user.type(field("Minimum"), "90000");
    await user.type(field("Maximum"), "80000");
    await user.type(field("Job posting URL"), "jobs.example.com");
    await user.type(field("Recruiter email"), "jordan@");
    await user.click(screen.getByRole("button", { name: "Add application" }));

    const company = field(/^Company/);
    await waitFor(() => {
      expect(company).toHaveFocus();
    });
    expect(company).toHaveAttribute("aria-invalid", "true");
    expect(company).toHaveAccessibleDescription("Company is required");
    expect(field(/^Job title/)).toHaveAccessibleDescription("Job title is required");
    expect(field("Maximum")).toHaveAccessibleDescription(
      "Yearly, e.g. 95000 Maximum salary must be greater than or equal to the minimum",
    );
    expect(field("Currency")).toHaveAccessibleDescription(
      "3-letter code, e.g. USD Currency is required when a salary is set",
    );
    expect(field("Job posting URL")).toHaveAccessibleDescription(
      "Enter a full web address starting with http:// or https://",
    );
    expect(field("Recruiter email")).toHaveAccessibleDescription(
      "Enter a valid email address, such as name@example.com",
    );
    expect(posts(calls)).toHaveLength(0);
  });

  it("shows the server's field errors on their fields", async () => {
    const { user } = await openForm({
      "POST /api/jobs": () =>
        apiError(400, "VALIDATION_ERROR", "Invalid request body", {
          formErrors: [],
          fieldErrors: { jobUrl: ["Enter a valid http or https URL"] },
        }),
    });
    await user.type(field(/^Company/), "Acme");
    await user.type(field(/^Job title/), "Engineer");
    // Passes the client's checks; the server has the last word.
    await user.type(field("Job posting URL"), "https://jobs.example.com/1");
    await user.click(screen.getByRole("button", { name: "Add application" }));

    await waitFor(() => {
      expect(field("Job posting URL")).toHaveAccessibleDescription(
        "Enter a valid http or https URL",
      );
    });
    expect(field("Job posting URL")).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["a server error", () => apiError(500, "INTERNAL_ERROR", "boom"), /on our side/],
    [
      "a network failure",
      () => Promise.reject(new TypeError("Failed to fetch")),
      /reach the server/,
    ],
  ] as const)("explains %s and keeps what was typed", async (_, respond, message) => {
    const { user, location } = await openForm({ "POST /api/jobs": respond });
    await user.type(field(/^Company/), "Acme");
    await user.type(field(/^Job title/), "Engineer");
    await user.click(screen.getByRole("button", { name: "Add application" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not add the application");
    expect(alert).toHaveTextContent(message);
    expect(alert).not.toHaveTextContent("boom");
    expect(field(/^Company/)).toHaveValue("Acme");
    expect(location()).toBe("/applications/new");
  });

  it("sends once when submitted twice quickly, and shows progress", async () => {
    const answer = deferred();
    const { calls, user } = await openForm({ "POST /api/jobs": () => answer.promise });
    await user.type(field(/^Company/), "Acme");
    await user.type(field(/^Job title/), "Engineer");
    const button = screen.getByRole("button", { name: "Add application" });
    const form = button.closest("form");
    if (!form) throw new Error("form not found");
    fireEvent.submit(form);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Adding…" })).toHaveAttribute("aria-busy", "true");
    });
    await user.click(screen.getByRole("button", { name: "Adding…" }));
    expect(posts(calls)).toHaveLength(1);

    answer.resolve(json(201, { job: created }));
    await screen.findByRole("heading", { level: 1, name: "Frontend Engineer" });
    expect(posts(calls)).toHaveLength(1);
  });

  it("can be cancelled back to the list", async () => {
    const { user, location } = await openForm();
    await user.click(screen.getByRole("link", { name: "Cancel" }));
    expect(location()).toBe("/applications");
  });
});

describe("edit application", () => {
  const job = makeJob({
    company: "Acme Robotics",
    jobTitle: "Frontend Engineer",
    status: "INTERVIEW",
    location: "Berlin, Germany",
    salaryMin: 70000,
    salaryMax: 85000,
    salaryCurrency: "EUR",
    notes: null,
  });
  const patches = (calls: ApiCall[]) => calls.filter((c) => c.method === "PATCH");

  async function openEdit(routes: Routes = {}) {
    const api = withApi({ [jobUrl(job.id)]: () => json(200, { job }), ...routes });
    const app = renderApp(`/applications/${job.id}/edit`);
    await screen.findByDisplayValue("Acme Robotics");
    return { ...api, ...app };
  }

  it("fills the form with the current values", async () => {
    await openEdit();
    expect(screen.getByRole("heading", { level: 1, name: "Edit application" })).toBeVisible();
    expect(field(/^Job title/)).toHaveValue("Frontend Engineer");
    expect(field("Status")).toHaveValue("INTERVIEW");
    expect(field("Work arrangement")).toHaveValue("HYBRID");
    expect(field("Application date")).toHaveValue("2026-11-01");
    expect(field("Minimum")).toHaveValue("70000");
    expect(field("Currency")).toHaveValue("EUR");
    expect(field("Notes")).toHaveValue("");
  });

  it("sends only the changed fields and shows the saved application", async () => {
    const saved = { ...job, status: "OFFER" as const, notes: "Great call", location: null };
    const { calls, user, location } = await openEdit({
      [jobUrl(job.id, "PATCH")]: () => json(200, { job: saved }),
    });
    await user.selectOptions(field("Status"), "Offer");
    await user.type(field("Notes"), "Great call");
    await user.clear(field("Location"));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Changes saved.");
    expect(location()).toBe(`/applications/${job.id}`);
    expect(patches(calls).map((c) => c.body)).toEqual([
      { location: null, status: "OFFER", notes: "Great call" },
    ]);
    expect(screen.getByText("Great call")).toBeVisible();
    expect(screen.getAllByText("Offer").length).toBeGreaterThan(0);
    expect(calls.filter((c) => c.path === `/api/jobs/${job.id}`)).toHaveLength(2); // GET + PATCH
  });

  it("sends nothing when nothing changed", async () => {
    const { calls, user, location } = await openEdit();
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("status")).toHaveTextContent("No changes to save");
    expect(patches(calls)).toHaveLength(0);
    expect(location()).toBe(`/applications/${job.id}/edit`);
  });

  it("shows the server's field errors on their fields", async () => {
    const { user } = await openEdit({
      [jobUrl(job.id, "PATCH")]: () =>
        apiError(400, "VALIDATION_ERROR", "Invalid salary", {
          formErrors: [],
          fieldErrors: {
            salaryMax: ["Maximum salary must be greater than or equal to the minimum"],
          },
        }),
    });
    await user.clear(field("Maximum"));
    await user.type(field("Maximum"), "90000");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(field("Maximum")).toHaveAccessibleDescription(
        "Yearly, e.g. 95000 Maximum salary must be greater than or equal to the minimum",
      );
    });
  });

  it("says so when the application was deleted meanwhile", async () => {
    const { user } = await openEdit({
      [jobUrl(job.id, "PATCH")]: () => apiError(404, "NOT_FOUND", "Job application not found"),
    });
    await user.type(field("Notes"), "x");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not save your changes");
    expect(alert).toHaveTextContent("Job application not found");
  });

  it("returns to the details page on Cancel", async () => {
    const { user, location } = await openEdit();
    await user.click(screen.getByRole("link", { name: "Cancel" }));
    expect(location()).toBe(`/applications/${job.id}`);
  });

  it("shows not found for a missing application", async () => {
    withApi({ [jobUrl(job.id)]: () => apiError(404, "NOT_FOUND", "Job application not found") });
    renderApp(`/applications/${job.id}/edit`);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Application not found" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to applications" })).toHaveAttribute(
      "href",
      "/applications",
    );
  });

  it("shows a load error with retry", async () => {
    let up = false;
    withApi({
      [jobUrl(job.id)]: () =>
        up ? json(200, { job }) : apiError(503, "SERVICE_UNAVAILABLE", "Database unavailable"),
    });
    const { user } = renderApp(`/applications/${job.id}/edit`);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load this application");
    up = true;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByDisplayValue("Acme Robotics")).toBeVisible();
  });
});
