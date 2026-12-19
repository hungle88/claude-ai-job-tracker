import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { apiError, json, mockApi, signedIn } from "./support/fakeApi";
import { renderApp } from "./support/renderApp";

type Routes = Record<string, () => Response | Promise<Response>>;

const input = {
  companyName: "Acme Robotics",
  jobTitle: "Backend Engineer",
  resumeText:
    "Backend engineer. Built a payments API in TypeScript serving 2M requests per day. Led a team of 4.",
  jobDescription:
    "Acme Robotics is hiring a backend engineer with TypeScript experience to build reliable APIs.",
};

const letter = `Dear Acme Robotics hiring team,

I am applying for the Backend Engineer role. I built a payments API in TypeScript that serves 2M requests per day.

Sincerely,`;

const status =
  (overrides: object = {}) =>
  () =>
    json(200, { available: true, limit: 20, used: 2, remaining: 18, resetsAt: null, ...overrides });

function setup(routes: Routes = {}) {
  const api = mockApi({
    ...signedIn,
    "GET /api/ai/status": status(),
    "POST /api/ai/cover-letter": () => json(200, { coverLetter: { letter, unverifiedClaims: [] } }),
    ...routes,
  });
  return { ...api, ...renderApp("/ai/cover-letter") };
}

type User = ReturnType<typeof setup>["user"];

async function fillIn(user: User, resumeText = input.resumeText) {
  await user.type(await screen.findByLabelText(/company name/i), input.companyName);
  await user.type(screen.getByLabelText(/job title/i), input.jobTitle);
  await user.type(screen.getByLabelText(/your resume or experience/i), resumeText);
  await user.type(screen.getByLabelText(/job description/i), input.jobDescription);
}

const letterBox = () => screen.getByRole("textbox", { name: "Cover letter" });
const generateCalls = (calls: ReturnType<typeof setup>["calls"]) =>
  calls.filter((call) => call.path === "/api/ai/cover-letter");

async function generate(user: User) {
  await user.click(screen.getByRole("button", { name: "Generate" }));
  await screen.findByRole("heading", { level: 2, name: "Your cover letter" });
}

describe("cover letter page", () => {
  it("discloses the external AI provider before anything is sent", async () => {
    const { calls } = setup();
    expect(await screen.findByRole("heading", { level: 1, name: "Cover letter" })).toBeVisible();
    expect(await screen.findByText(/18 of 20 AI requests left/)).toBeVisible();
    expect(
      screen.getByText(
        /When you select Generate, the company name, job title, your resume or experience, and the job description are sent to Anthropic/,
      ),
    ).toBeVisible();
    expect(generateCalls(calls)).toHaveLength(0);
  });

  it("generates an editable letter from the details entered", async () => {
    const { user, calls } = setup();
    await fillIn(user);
    await generate(user);

    expect(generateCalls(calls)).toEqual([
      expect.objectContaining({ method: "POST", body: input }),
    ]);
    const box = letterBox();
    expect(box).toHaveValue(letter);
    await waitFor(() => {
      expect(box).toHaveFocus();
    });
    expect(screen.getByText(/Written by AI from what you entered/)).toBeVisible();
    expect(screen.queryByText(/Check these statements/)).not.toBeInTheDocument();

    await user.type(box, " Ada");
    expect(box).toHaveValue(`${letter} Ada`);
  });

  it("copies the letter as edited", async () => {
    const { user } = setup();
    await fillIn(user);
    await generate(user);
    await user.type(letterBox(), " Ada");

    await user.click(screen.getByRole("button", { name: "Copy letter" }));
    expect(await screen.findByText("Copied to clipboard.")).toHaveAttribute("role", "status");
    expect(await navigator.clipboard.readText()).toBe(`${letter} Ada`);
  });

  it("says so when copying fails", async () => {
    const { user } = setup();
    await fillIn(user);
    await generate(user);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));

    await user.click(screen.getByRole("button", { name: "Copy letter" }));
    expect(
      await screen.findByText("Couldn’t copy. Select the letter and copy it yourself."),
    ).toBeVisible();
  });

  it("lists statements the resume doesn't support", async () => {
    const { user } = setup({
      "POST /api/ai/cover-letter": () =>
        json(200, { coverLetter: { letter, unverifiedClaims: ["You have five years of Go"] } }),
    });
    await fillIn(user);
    await generate(user);
    const warning = screen.getByRole("alert");
    expect(warning).toHaveTextContent("Check these statements before you send the letter");
    expect(within(warning).getByRole("listitem")).toHaveTextContent("You have five years of Go");
  });

  it("shows a loading state and sends once", async () => {
    let finish: (response: Response) => void = () => undefined;
    const { user, calls } = setup({
      "POST /api/ai/cover-letter": () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    });
    await fillIn(user);
    const form = screen.getByRole("button", { name: "Generate" }).closest("form");
    if (!form) throw new Error("form not found");
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(await screen.findByText(/Writing your cover letter/)).toHaveAttribute("role", "status");
    expect(screen.getByRole("button", { name: "Generating…" })).toBeVisible();
    expect(screen.getByLabelText(/company name/i)).toHaveAttribute("readonly");
    expect(generateCalls(calls)).toHaveLength(1);

    finish(json(200, { coverLetter: { letter, unverifiedClaims: [] } }));
    expect(await screen.findByRole("heading", { name: "Your cover letter" })).toBeVisible();
    expect(generateCalls(calls)).toHaveLength(1);
  });

  it("validates every field before sending", async () => {
    const { user, calls } = setup();
    await user.click(await screen.findByRole("button", { name: "Generate" }));
    expect(await screen.findByText("Enter the company name")).toBeVisible();
    expect(screen.getByText("Enter the job title")).toBeVisible();
    expect(screen.getByText("Paste your resume or describe your experience")).toBeVisible();
    expect(screen.getByText("Paste the job description")).toBeVisible();
    expect(screen.getByLabelText(/company name/i)).toHaveAccessibleDescription(
      "Enter the company name",
    );
    expect(generateCalls(calls)).toHaveLength(0);
  });

  it("asks before sending personal information", async () => {
    const { user, calls } = setup();
    await fillIn(user, `${input.resumeText} Reach me at ada@example.com.`);
    await user.click(screen.getByRole("button", { name: "Generate" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Send personal information?" });
    expect(dialog).toHaveTextContent("Your resume or experience contains an email address.");
    await user.click(within(dialog).getByRole("button", { name: "Cancel and edit" }));
    expect(generateCalls(calls)).toHaveLength(0);
  });

  it("asks before replacing an edited letter, and keeps it on cancel", async () => {
    const { user, calls } = setup();
    await fillIn(user);
    await generate(user);
    await user.type(letterBox(), " My edit.");

    await user.click(screen.getByRole("button", { name: "Generate" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Replace your edited letter?" });
    await user.click(within(dialog).getByRole("button", { name: "Keep my letter" }));
    expect(letterBox()).toHaveValue(`${letter} My edit.`);
    expect(generateCalls(calls)).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Generate" }));
    await user.click(await screen.findByRole("button", { name: "Replace it" }));
    await waitFor(() => {
      expect(letterBox()).toHaveValue(letter);
    });
    expect(generateCalls(calls)).toHaveLength(2);
  });

  it("generates again without asking when the letter is unedited", async () => {
    const { user, calls } = setup();
    await fillIn(user);
    await generate(user);
    await user.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => {
      expect(generateCalls(calls)).toHaveLength(2);
    });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it.each([
    [502, "AI_INVALID_OUTPUT", "The AI returned an unusable answer. Try again."],
    [503, "AI_UNAVAILABLE", "The AI service is busy or unavailable. Try again in a few minutes."],
    [429, "AI_BUSY", "You already have an AI request running. Wait for it to finish."],
  ])("shows a %i %s error and keeps the input", async (code, errorCode, message) => {
    const { user } = setup({
      "POST /api/ai/cover-letter": () => apiError(code, errorCode, message),
    });
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Generate" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The letter couldn’t be written");
    expect(alert).toHaveTextContent(message);
    expect(screen.getByLabelText(/company name/i)).toHaveValue(input.companyName);
  });

  it("shows a server field error on its field", async () => {
    const { user } = setup({
      "POST /api/ai/cover-letter": () =>
        apiError(400, "VALIDATION_ERROR", "Invalid request", {
          formErrors: [],
          fieldErrors: { jobTitle: ["Job title must be at most 200 characters"] },
        }),
    });
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Generate" }));
    expect(await screen.findByText("Job title must be at most 200 characters")).toBeVisible();
    expect(screen.getByLabelText(/job title/i)).toHaveFocus();
  });

  it("cancels the request when the user leaves the page", async () => {
    const { user, calls } = setup({
      "POST /api/ai/cover-letter": () => new Promise<Response>(() => undefined), // never answers
    });
    await fillIn(user);
    await user.click(screen.getByRole("button", { name: "Generate" }));
    const request = await waitFor(() => {
      const call = calls.find((c) => c.path === "/api/ai/cover-letter");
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
    expect(await screen.findByText("AI writing is turned off")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Generate" })).not.toBeInTheDocument();
  });

  it("doesn't keep the resume text in the query cache", async () => {
    const { user, queryClient } = setup();
    await fillIn(user);
    await generate(user);
    await waitFor(() => {
      expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    });
    expect(
      JSON.stringify(
        queryClient
          .getQueryCache()
          .getAll()
          .map((query) => query.state.data),
      ),
    ).not.toContain("payments API");
  });
});
