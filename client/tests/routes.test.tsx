import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { apiRequest } from "../src/api/http";
import { apiError, json, mockApi, signedIn, signedOut, testUser } from "./support/fakeApi";
import { renderApp } from "./support/renderApp";

const JOB_ID = "cmjob000000000000000000a1"; // c + 24 lowercase alphanumerics

const protectedPages = [
  ["/dashboard", "Dashboard"],
  ["/applications", "Applications"],
  ["/applications/new", "New application"],
  [`/applications/${JOB_ID}`, "Application details"],
  [`/applications/${JOB_ID}/edit`, "Edit application"],
  ["/ai/resume-analysis", "Resume analysis"],
  ["/ai/cover-letter", "Cover letter"],
] as const;

describe("signed-in routes", () => {
  it.each(protectedPages)("%s shows the %s page inside the app layout", async (path, heading) => {
    mockApi(signedIn);
    renderApp(path);
    expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByText(testUser.name)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /account menu/ })).toBeInTheDocument();
    await waitFor(() => {
      expect(document.title).toBe(`${heading} · Claude AI Job Tracker`);
    });
  });

  it("marks the current section in the navigation", async () => {
    mockApi(signedIn);
    renderApp("/ai/cover-letter");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Cover letter" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(nav).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("navigates between sections from the navigation", async () => {
    mockApi(signedIn);
    const { user, location } = renderApp("/dashboard");
    const nav = await screen.findByRole("navigation", { name: "Main" });
    await user.click(within(nav).getByRole("link", { name: "Applications" }));
    expect(await screen.findByRole("heading", { name: "Applications" })).toBeInTheDocument();
    expect(location()).toBe("/applications");
  });

  it("sends / to the dashboard", async () => {
    mockApi(signedIn);
    const { location } = renderApp("/");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(location()).toBe("/dashboard");
  });

  it.each([
    "/applications/not-an-id",
    "/applications/123/edit",
    "/applications/CMJOB000000000000000000A1",
  ])("shows not found for a malformed id (%s) without calling the jobs API", async (path) => {
    const { calls } = mockApi(signedIn);
    renderApp(path);
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(calls.map((c) => c.path)).toEqual(["/api/auth/me"]);
  });
});

describe("signed-out access", () => {
  it.each(protectedPages)("%s redirects to log in, remembering the page", async (path) => {
    mockApi(signedOut);
    const { location } = renderApp(path);
    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    if (path === "/dashboard") {
      expect(location()).toBe("/login");
    } else {
      expect(location()).toBe(`/login?${new URLSearchParams({ redirectTo: path }).toString()}`);
    }
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
  });

  it("keeps the query string of the page it came from", async () => {
    mockApi(signedOut);
    const { location } = renderApp("/applications?status=APPLIED");
    await screen.findByRole("heading", { name: "Log in" });
    expect(location()).toBe("/login?redirectTo=%2Fapplications%3Fstatus%3DAPPLIED");
  });

  it("shows the registration page", async () => {
    mockApi(signedOut);
    renderApp("/register");
    expect(await screen.findByRole("heading", { name: "Create an account" })).toBeInTheDocument();
  });
});

describe("guest-only pages", () => {
  it.each(["/login", "/register"])("%s sends a signed-in user to the dashboard", async (path) => {
    mockApi(signedIn);
    const { location } = renderApp(path);
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(location()).toBe("/dashboard");
  });

  it("sends a signed-in user to a safe redirectTo", async () => {
    mockApi(signedIn);
    const { location } = renderApp("/login?redirectTo=%2Fai%2Fresume-analysis");
    expect(await screen.findByRole("heading", { name: "Resume analysis" })).toBeInTheDocument();
    expect(location()).toBe("/ai/resume-analysis");
  });

  it("ignores a redirectTo that points off-site", async () => {
    mockApi(signedIn);
    const { location } = renderApp("/login?redirectTo=%2F%2Fevil.example%2Fphish");
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(location()).toBe("/dashboard");
  });
});

describe("session check", () => {
  it("announces that it is checking the session", async () => {
    let answer: (response: Response) => void = () => undefined;
    mockApi({
      "GET /api/auth/me": () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    renderApp("/dashboard");
    expect(screen.getByRole("status")).toHaveTextContent("Checking your session…");
    answer(json(200, { user: testUser }));
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("shows an error with retry, not the login page, when the server is down", async () => {
    let up = false;
    const { calls } = mockApi({
      "GET /api/auth/me": () =>
        up
          ? json(200, { user: testUser })
          : apiError(503, "SERVICE_UNAVAILABLE", "Database unavailable"),
    });
    const { user, location } = renderApp("/applications");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not check your session");
    expect(alert).toHaveTextContent(/on our side/);
    expect(alert).not.toHaveTextContent("Database unavailable");
    expect(location()).toBe("/applications");
    expect(calls).toHaveLength(3); // 1 attempt + 2 retries

    up = true;
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Applications" })).toBeInTheDocument();
  });

  it("returns to the login page, then back, when the session expires mid-use", async () => {
    mockApi({
      ...signedIn,
      "GET /api/jobs": () => apiError(401, "UNAUTHORIZED", "Authentication required"),
    });
    const { queryClient, location } = renderApp("/applications");
    await screen.findByRole("heading", { name: "Applications" });

    await queryClient
      .query({
        queryKey: ["jobs"],
        queryFn: () => apiRequest("/jobs", { schema: z.unknown() }),
      })
      .catch(() => undefined);

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(location()).toBe("/login?redirectTo=%2Fapplications");
  });
});

describe("unknown paths", () => {
  it.each(["/does-not-exist", "/applications/new/extra"])("%s shows the 404 page", async (path) => {
    mockApi(signedOut);
    renderApp(path);
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
  });
});
