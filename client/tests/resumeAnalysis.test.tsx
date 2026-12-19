import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { JobAnalysis } from "../src/features/ai/api";
import { apiError, json, mockApi, signedIn } from "./support/fakeApi";
import { renderApp } from "./support/renderApp";

type Routes = Record<string, () => Response | Promise<Response>>;

const resume =
  "Senior software engineer. Built a payments API in TypeScript serving 2M requests a day. Led a team of 4.";
const jobDescription =
  "Backend engineer with TypeScript, Node.js and Kubernetes experience, and some team leadership.";

const analysis: JobAnalysis = {
  summary: "A strong match for the TypeScript and leadership requirements.",
  matchingSkills: [{ skill: "TypeScript", evidence: "Built a payments API in TypeScript" }],
  missingSkills: [
    { skill: "Kubernetes", status: "missing", note: "Not mentioned in your resume." },
    {
      skill: "Node.js",
      status: "unverified",
      note: "A payments API suggests it, but it isn't named.",
    },
  ],
  strengths: [{ point: "Team leadership", evidence: "Led a team of 4" }],
  experienceGaps: [],
  recommendations: [
    { action: "Name the runtime the payments API used.", reason: "It's a requirement." },
  ],
};

const status =
  (overrides: object = {}) =>
  () =>
    json(200, { available: true, limit: 20, used: 3, remaining: 17, resetsAt: null, ...overrides });

function setup(routes: Routes = {}) {
  const api = mockApi({
    ...signedIn,
    "GET /api/ai/status": status(),
    "POST /api/ai/analyze-job": () => json(200, { analysis }),
    ...routes,
  });
  return { ...api, ...renderApp("/ai/resume-analysis") };
}

async function fillIn(user: ReturnType<typeof setup>["user"], resumeText = resume) {
  await user.type(await screen.findByLabelText(/your resume/i), resumeText);
  await user.type(screen.getByLabelText(/job description/i), jobDescription);
}

const analyzeCalls = (calls: ReturnType<typeof setup>["calls"]) =>
  calls.filter((call) => call.path === "/api/ai/analyze-job");

describe("resume analysis page", () => {
  it("tells the user the text goes to an external AI provider, and shows the usage left", async () => {
    setup();
    expect(await screen.findByRole("heading", { level: 1, name: "Resume analysis" })).toBeVisible();
    expect(document.title).toMatch(/^Resume analysis/);
    expect(
      await screen.findByText(
        "17 of 20 AI requests left in the last 24 hours, shared by resume analysis and cover letters.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/your resume and the job description are sent to Anthropic/i),
    ).toBeVisible();
  });

  it("analyzes the documents and shows every section of the results", async () => {
    const { user, calls } = setup();
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    const heading = await screen.findByRole("heading", { level: 2, name: "Analysis results" });
    await waitFor(() => {
      expect(heading).toHaveFocus();
    });
    expect(analyzeCalls(calls)).toEqual([
      expect.objectContaining({ method: "POST", body: { resumeText: resume, jobDescription } }),
    ]);

    const section = (name: string) => screen.getByRole("region", { name });
    expect(within(section("Summary")).getByText(analysis.summary)).toBeVisible();
    const matching = section("Matching skills");
    expect(within(matching).getByText("TypeScript")).toBeVisible();
    expect(matching.querySelector("blockquote")).toHaveTextContent(
      "From your resume: “Built a payments API in TypeScript”",
    );
    const missing = section("Missing or unverified skills");
    expect(within(missing).getByText("Kubernetes")).toHaveTextContent("KubernetesMissing");
    expect(within(missing).getByText("Node.js")).toHaveTextContent("Node.jsUnverified");
    expect(within(section("Strengths")).getByText("Team leadership")).toBeVisible();
    expect(within(section("Experience gaps")).getByText("None found.")).toBeVisible();
    expect(
      within(section("Recommendations")).getByText("Name the runtime the payments API used."),
    ).toBeVisible();
  });

  it("shows a loading state while waiting, and doesn't send twice", async () => {
    let finish: (response: Response) => void = () => undefined;
    const { user, calls } = setup({
      "POST /api/ai/analyze-job": () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    });
    await fillIn(user);
    const button = screen.getByRole("button", { name: "Analyze" });
    await user.click(button);

    expect(await screen.findByText(/This can take up to two minutes/)).toHaveAttribute(
      "role",
      "status",
    );
    expect(button).toHaveTextContent("Analyzing…");
    expect(screen.getByLabelText(/your resume/i)).toHaveAttribute("readonly");
    await user.click(button);
    expect(analyzeCalls(calls)).toHaveLength(1);

    finish(json(200, { analysis }));
    expect(await screen.findByRole("heading", { name: "Analysis results" })).toBeVisible();
    expect(screen.queryByText(/This can take up to two minutes/)).not.toBeInTheDocument();
  });

  it("sends once when the form is submitted twice in a row", async () => {
    const { user, calls } = setup();
    await fillIn(user);
    const form = screen.getByRole("button", { name: "Analyze" }).closest("form");
    if (!form) throw new Error("form not found");
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(await screen.findByRole("heading", { name: "Analysis results" })).toBeVisible();
    expect(analyzeCalls(calls)).toHaveLength(1);
  });

  it("validates both fields before sending anything", async () => {
    const { user, calls } = setup();
    await user.click(await screen.findByRole("button", { name: "Analyze" }));
    expect(await screen.findByText("Paste the resume")).toBeVisible();
    expect(screen.getByText("Paste the job description")).toBeVisible();
    expect(screen.getByLabelText(/your resume/i)).toHaveAccessibleDescription(/Paste the resume/);

    await user.type(screen.getByLabelText(/your resume/i), "Too short");
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(await screen.findByText("Resume must be at least 50 characters")).toBeVisible();
    expect(analyzeCalls(calls)).toHaveLength(0);
  });

  it("asks before sending personal information, and sends nothing on cancel", async () => {
    const { user, calls } = setup();
    await fillIn(user, `${resume} Contact: ada@example.com, +44 20 7946 0958.`);
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Send personal information?" });
    expect(dialog).toHaveTextContent("Your resume contains an email address and a phone number.");
    expect(within(dialog).getByRole("button", { name: "Cancel and edit" })).toHaveFocus();
    await user.click(within(dialog).getByRole("button", { name: "Cancel and edit" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(analyzeCalls(calls)).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Analyze" }));
    await user.click(await screen.findByRole("button", { name: "Send anyway" }));
    expect(await screen.findByRole("heading", { name: "Analysis results" })).toBeVisible();
    expect(analyzeCalls(calls)).toHaveLength(1);
  });

  it.each([
    [502, "AI_INVALID_OUTPUT", "The AI returned an unusable answer. Try again."],
    [504, "AI_TIMEOUT", "The AI service took too long to respond. Try again."],
    [422, "AI_REFUSED", "The AI declined this request."],
    [429, "AI_QUOTA_EXCEEDED", "You have used all 20 AI requests for the last 24 hours."],
  ])("shows a %i %s error and keeps the text", async (code, errorCode, message) => {
    const { user } = setup({
      "POST /api/ai/analyze-job": () => apiError(code, errorCode, message),
    });
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Analyze" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The analysis failed");
    expect(alert).toHaveTextContent(message);
    expect(screen.getByLabelText(/your resume/i)).toHaveValue(resume);
    expect(screen.queryByRole("heading", { name: "Analysis results" })).not.toBeInTheDocument();
  });

  it("shows a server field error on its field", async () => {
    const { user } = setup({
      "POST /api/ai/analyze-job": () =>
        apiError(400, "VALIDATION_ERROR", "Invalid request", {
          formErrors: [],
          fieldErrors: { jobDescription: ["Job description must be at most 50,000 characters"] },
        }),
    });
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(
      await screen.findByText("Job description must be at most 50,000 characters"),
    ).toBeVisible();
    expect(screen.getByLabelText(/job description/i)).toHaveFocus();
  });

  it("refreshes the usage after an analysis", async () => {
    let used = 3;
    const { user } = setup({
      "GET /api/ai/status": () =>
        json(200, { available: true, limit: 20, used, remaining: 20 - used, resetsAt: null }),
      "POST /api/ai/analyze-job": () => {
        used += 1;
        return json(200, { analysis });
      },
    });
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    expect(
      await screen.findByText(
        "16 of 20 AI requests left in the last 24 hours, shared by resume analysis and cover letters.",
      ),
    ).toBeVisible();
  });

  it("says when the limit resets", async () => {
    setup({
      "GET /api/ai/status": status({
        used: 20,
        remaining: 0,
        resetsAt: "2026-12-19T10:00:00.000Z",
      }),
    });
    expect(await screen.findByText(/0 of 20 AI requests left/)).toHaveTextContent(
      /You can make another after .+\./,
    );
  });

  it("cancels the request when the user leaves the page", async () => {
    const { user, calls } = setup({
      "POST /api/ai/analyze-job": () => new Promise<Response>(() => undefined), // never answers
    });
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    const request = await waitFor(() => {
      const call = calls.find((c) => c.path === "/api/ai/analyze-job");
      if (!call?.signal) throw new Error("not sent yet");
      return call.signal;
    });
    expect(request.aborted).toBe(false);

    const nav = screen.getByRole("navigation", { name: "Main" });
    await user.click(within(nav).getByRole("link", { name: "Dashboard" }));
    await screen.findByRole("heading", { level: 1, name: "Dashboard" });
    expect(request.aborted).toBe(true);
  });

  it("explains when AI is turned off, with no form", async () => {
    setup({ "GET /api/ai/status": status({ available: false }) });
    expect(await screen.findByText("AI analysis is turned off")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Analyze" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/your resume/i)).not.toBeInTheDocument();
  });

  it("offers a retry when the status can't be loaded", async () => {
    let fail = true;
    const { user } = setup({
      "GET /api/ai/status": () => (fail ? apiError(400, "BAD", "Could not load") : status()()),
    });
    expect(await screen.findByText("Couldn’t check AI availability")).toBeVisible();
    fail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: "Analyze" })).toBeVisible();
  });

  it("doesn't keep the resume text in the query cache", async () => {
    const { user, queryClient } = setup();
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Analyze" }));
    await screen.findByRole("heading", { name: "Analysis results" });
    await waitFor(() => {
      expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    });
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((q) => q.state.data),
      ),
    ).not.toContain("payments API");
  });
});
