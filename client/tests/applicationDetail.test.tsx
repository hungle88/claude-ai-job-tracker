import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, json, mockApi, signedIn } from "./support/fakeApi";
import type { ApiCall } from "./support/fakeApi";
import { jobUrl, listUrl, makeJob, makePage } from "./support/jobs";
import { renderApp } from "./support/renderApp";

type Routes = Record<string, () => Response | Promise<Response>>;

const job = makeJob({
  company: "Acme Robotics",
  jobTitle: "Frontend Engineer",
  status: "INTERVIEW",
  location: "Berlin, Germany",
  workArrangement: "HYBRID",
  salaryMin: 70000,
  salaryMax: 85000,
  salaryCurrency: "EUR",
  appliedDate: "2026-11-01",
  jobUrl: "https://jobs.example.com/acme/frontend",
  jobDescription: "Build the product UI.\n\nReact and TypeScript.",
  recruiterName: "Jordan Smith",
  recruiterEmail: "jordan@example.com",
  notes: "Second interview on Friday.",
  createdAt: "2026-10-30T12:00:00.000Z",
  updatedAt: "2026-11-02T12:00:00.000Z",
});

function openDetails(routes: Routes = {}, subject = job) {
  const api = mockApi({
    ...signedIn,
    [jobUrl(subject.id)]: () => json(200, { job: subject }),
    ...routes,
  });
  const app = renderApp(`/applications/${subject.id}`);
  return { ...api, ...app };
}

const term = (name: string) => {
  const dt = screen.getByText(name, { selector: "dt" });
  const dd = dt.nextElementSibling;
  if (!dd) throw new Error(`no value for ${name}`);
  return dd;
};

describe("application details", () => {
  it("shows everything recorded about the application", async () => {
    openDetails();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Frontend Engineer" }),
    ).toBeVisible();
    expect(screen.getByText("Acme Robotics")).toBeVisible();
    expect(document.title).toBe("Frontend Engineer at Acme Robotics · Claude AI Job Tracker");

    expect(term("Status")).toHaveTextContent("Interview");
    expect(term("Location")).toHaveTextContent("Berlin, Germany");
    expect(term("Work arrangement")).toHaveTextContent("Hybrid");
    expect(term("Salary")).toHaveTextContent("€70,000 – €85,000");
    expect(term("Application date")).toHaveTextContent("Nov 1, 2026");
    expect(term("Name")).toHaveTextContent("Jordan Smith");

    const posting = screen.getByRole("link", { name: /jobs\.example\.com.*opens in a new tab/ });
    expect(posting).toHaveAttribute("href", job.jobUrl);
    expect(posting).toHaveAttribute("target", "_blank");
    expect(posting).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: "jordan@example.com" })).toHaveAttribute(
      "href",
      "mailto:jordan@example.com",
    );

    const description = within(screen.getByRole("region", { name: "Job description" }));
    expect(description.getByText(/Build the product UI\.\s+React and TypeScript\./)).toHaveClass(
      "whitespace-pre-wrap",
    );
    expect(screen.getByRole("region", { name: "Notes" })).toHaveTextContent(
      "Second interview on Friday.",
    );
    expect(screen.getByText(/^Added/)).toHaveTextContent(
      /Added Oct 30, 2026 · Last updated Nov 2, 2026/,
    );
  });

  it("says what is missing", async () => {
    const bare = makeJob({
      location: null,
      workArrangement: null,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      appliedDate: null,
      jobUrl: null,
      recruiterName: null,
      recruiterEmail: null,
      jobDescription: null,
      notes: null,
    });
    openDetails({}, bare);
    await screen.findByRole("heading", { level: 1, name: bare.jobTitle });
    for (const name of ["Location", "Work arrangement", "Salary", "Job posting", "Name", "Email"]) {
      expect(term(name)).toHaveTextContent("Not set");
    }
    expect(term("Application date")).toHaveTextContent("Not applied yet");
    expect(screen.getByText("No description saved.")).toBeVisible();
    expect(screen.getByText("No notes yet.")).toBeVisible();
  });

  it("never renders a non-web link as a link", async () => {
    const unsafe = makeJob({ jobUrl: "javascript:alert(1)" });
    openDetails({}, unsafe);
    await screen.findByRole("heading", { level: 1, name: unsafe.jobTitle });
    expect(term("Job posting")).toHaveTextContent("javascript:alert(1)");
    expect(within(term("Job posting") as HTMLElement).queryByRole("link")).not.toBeInTheDocument();
  });

  it("links to the edit page", async () => {
    const { user, location } = openDetails();
    await user.click(
      await screen.findByRole("link", { name: "Edit Acme Robotics, Frontend Engineer" }),
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: "Edit application" }),
    ).toBeVisible();
    expect(location()).toBe(`/applications/${job.id}/edit`);
  });

  it("announces loading", async () => {
    openDetails({ [jobUrl(job.id)]: () => new Promise<Response>(() => undefined) });
    expect(await screen.findByText("Loading application")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { level: 1, name: "Application details" })).toBeVisible();
  });

  it("shows a load error with retry", async () => {
    let up = false;
    const { user } = openDetails({
      [jobUrl(job.id)]: () =>
        up ? json(200, { job }) : apiError(503, "SERVICE_UNAVAILABLE", "Database unavailable"),
    });
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not load this application");
    expect(alert).not.toHaveTextContent("Database unavailable");
    up = true;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Frontend Engineer" }),
    ).toBeVisible();
  });

  it("shows not found for a missing or someone else's application, without retrying", async () => {
    const { calls } = openDetails({
      [jobUrl(job.id)]: () => apiError(404, "NOT_FOUND", "Job application not found"),
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: "Application not found" }),
    ).toBeVisible();
    expect(document.title).toBe("Application not found · Claude AI Job Tracker");
    expect(calls.filter((c) => c.path === `/api/jobs/${job.id}`)).toHaveLength(1);
  });
});

describe("deleting an application", () => {
  const deletes = (calls: ApiCall[]) => calls.filter((c) => c.method === "DELETE");

  async function openDialog(routes: Routes = {}) {
    const app = openDetails({ [listUrl()]: () => json(200, makePage([])), ...routes });
    await app.user.click(await screen.findByRole("button", { name: "Delete" }));
    return {
      ...app,
      dialog: await screen.findByRole("alertdialog", { name: "Delete this application?" }),
    };
  }

  it("asks first, starting on Cancel, and Cancel keeps the application", async () => {
    const { calls, user, dialog } = await openDialog();
    expect(dialog).toHaveAccessibleDescription(
      /Acme Robotics – Frontend Engineer will be permanently deleted/,
    );
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toHaveFocus();

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
    expect(deletes(calls)).toHaveLength(0);
  });

  it("deletes on confirmation, returns to the list and forgets the record", async () => {
    const { calls, user, dialog, location, queryClient, router } = await openDialog({
      [jobUrl(job.id, "DELETE")]: () => new Response(null, { status: 204 }),
    });
    await user.click(within(dialog).getByRole("button", { name: "Delete application" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Applications" })).toBeVisible();
    expect(location()).toBe("/applications");
    expect(screen.getByText("Application deleted.")).toBeVisible();
    expect(deletes(calls).map((c) => c.path)).toEqual([`/api/jobs/${job.id}`]);
    expect(queryClient.getQueryData(["jobs", "detail", job.id])).toBeUndefined();
    // The deleted record is never fetched again.
    expect(
      calls.filter((c) => c.method === "GET" && c.path === `/api/jobs/${job.id}`),
    ).toHaveLength(1);
    // The confirmation is one-time: it is removed from the history entry.
    await waitFor(() => {
      expect(router.state.location.state).toBeNull();
    });
  });

  it("reloads a list that was already loaded", async () => {
    let listed = [job];
    const { calls, user } = (() => {
      const api = mockApi({
        ...signedIn,
        [listUrl()]: () => json(200, makePage(listed)),
        [jobUrl(job.id)]: () => json(200, { job }),
        [jobUrl(job.id, "DELETE")]: () => {
          listed = [];
          return new Response(null, { status: 204 });
        },
      });
      return { ...api, ...renderApp("/applications") };
    })();
    await user.click(await screen.findByRole("link", { name: "Acme Robotics" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    await user.click(await screen.findByRole("button", { name: "Delete application" }));

    expect(
      await screen.findByRole("heading", { level: 2, name: "No applications yet" }),
    ).toBeVisible();
    expect(calls.filter((c) => c.path === "/api/jobs?page=1&pageSize=20")).toHaveLength(2);
  });

  it("shows a failure inside the dialog and lets the user try again", async () => {
    let up = false;
    const { calls, user, dialog, location } = await openDialog({
      [jobUrl(job.id, "DELETE")]: () =>
        up ? new Response(null, { status: 204 }) : apiError(500, "INTERNAL_ERROR", "boom"),
    });
    await user.click(within(dialog).getByRole("button", { name: "Delete application" }));

    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Could not delete the application");
    expect(alert).toHaveTextContent(/on our side/);
    expect(location()).toBe(`/applications/${job.id}`);

    up = true;
    await user.click(within(dialog).getByRole("button", { name: "Delete application" }));
    expect(await screen.findByText("Application deleted.")).toBeVisible();
    expect(deletes(calls)).toHaveLength(2); // mutations never retry on their own
  });

  it("treats an application that is already gone as deleted", async () => {
    const { user, dialog, location } = await openDialog({
      [jobUrl(job.id, "DELETE")]: () => apiError(404, "NOT_FOUND", "Job application not found"),
    });
    await user.click(within(dialog).getByRole("button", { name: "Delete application" }));
    expect(await screen.findByText("Application deleted.")).toBeVisible();
    expect(location()).toBe("/applications");
  });

  it("deletes once when confirmed twice quickly, and can't be dismissed meanwhile", async () => {
    let answer: (response: Response) => void = () => undefined;
    const { calls, user, dialog } = await openDialog({
      [jobUrl(job.id, "DELETE")]: () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    const confirm = within(dialog).getByRole("button", { name: "Delete application" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    expect(await within(dialog).findByRole("button", { name: "Deleting…" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(within(dialog).getByRole("button", { name: "Cancel" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("alertdialog")).toBeVisible();
    expect(deletes(calls)).toHaveLength(1);

    answer(new Response(null, { status: 204 }));
    expect(await screen.findByText("Application deleted.")).toBeVisible();
    expect(deletes(calls)).toHaveLength(1);
  });
});
