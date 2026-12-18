import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { hardNavigate } from "../src/lib/navigation";
import { apiError, json, mockApi, signedIn, signedOut, testUser } from "./support/fakeApi";
import { renderApp } from "./support/renderApp";

vi.mock("../src/lib/navigation", () => ({ hardNavigate: vi.fn() }));

const PASSWORD = "correct horse battery";

describe("login", () => {
  it("signs in and returns to the page the user was sent from", async () => {
    const { calls } = mockApi({
      ...signedOut,
      "POST /api/auth/login": () => json(200, { user: testUser }),
    });
    const { user, location } = renderApp("/applications/new");
    await screen.findByRole("heading", { name: "Log in" });

    await user.type(screen.getByLabelText("Email"), "  ada@example.com ");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("heading", { name: "New application" })).toBeInTheDocument();
    expect(location()).toBe("/applications/new");
    const login = calls.find((c) => c.method === "POST");
    expect({ path: login?.path, body: login?.body }).toEqual({
      path: "/api/auth/login",
      body: { email: "ada@example.com", password: PASSWORD },
    });
  });

  it("goes to the dashboard when redirectTo points off-site", async () => {
    mockApi({ ...signedOut, "POST /api/auth/login": () => json(200, { user: testUser }) });
    const { user, location } = renderApp("/login?redirectTo=https%3A%2F%2Fevil.example");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(location()).toBe("/dashboard");
  });

  it("discards cached data from before sign-in", async () => {
    mockApi({ ...signedOut, "POST /api/auth/login": () => json(200, { user: testUser }) });
    const { user, queryClient } = renderApp("/login");
    queryClient.setQueryData(["jobs", "list"], { data: ["someone else's"] });
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await screen.findByRole("heading", { name: "Dashboard" });
    expect(queryClient.getQueryData(["jobs", "list"])).toBeUndefined();
  });

  it("validates before calling the API, with errors linked to the fields", async () => {
    const { calls } = mockApi(signedOut);
    const { user } = renderApp("/login");
    await user.click(await screen.findByRole("button", { name: "Log in" }));

    const email = screen.getByLabelText("Email");
    const password = screen.getByLabelText("Password");
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(email).toHaveAccessibleDescription("Email is required");
    expect(password).toHaveAccessibleDescription("Password is required");
    expect(email).toHaveFocus();

    await user.type(email, "not-an-email");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(email).toHaveAccessibleDescription("Enter a valid email address");
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it.each([
    [
      "wrong credentials",
      () => apiError(401, "UNAUTHORIZED", "Invalid email or password"),
      "Invalid email or password",
    ],
    [
      "rate limiting",
      () => apiError(429, "RATE_LIMITED", "Too many attempts. Please try again later."),
      "Too many attempts. Please try again later.",
    ],
    [
      "a server error",
      () => apiError(503, "SERVICE_UNAVAILABLE", "Database unavailable"),
      "Something went wrong on our side",
    ],
  ])("announces %s and stays signed out", async (_label, response, message) => {
    mockApi({ ...signedOut, "POST /api/auth/login": response });
    const { user, location } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Log in" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Could not log in");
    expect(alert).toHaveTextContent(message);
    expect(location()).toBe("/login");
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  it("announces a network failure", async () => {
    mockApi(signedOut);
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/unable to reach the server/i);
  });

  it("disables the button while signing in", async () => {
    let answer: (response: Response) => void = () => undefined;
    mockApi({
      ...signedOut,
      "POST /api/auth/login": () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    const busy = await screen.findByRole("button", { name: "Logging in…" });
    expect(busy).toHaveAttribute("aria-disabled", "true");
    expect(busy).toHaveAttribute("aria-busy", "true");
    await user.click(busy); // ignored while busy: no second request
    expect(vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(
      1,
    );
    answer(json(200, { user: testUser }));
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("keeps redirectTo when switching to registration", async () => {
    mockApi(signedOut);
    const { user, location } = renderApp("/login?redirectTo=%2Fapplications");
    await user.click(await screen.findByRole("link", { name: "Create an account" }));
    await screen.findByRole("heading", { name: "Create an account" });
    expect(location()).toBe("/register?redirectTo=%2Fapplications");
  });
});

describe("login safeguards", () => {
  function pendingLogin() {
    let answer: (response: Response) => void = () => undefined;
    const api = mockApi({
      ...signedOut,
      "POST /api/auth/login": () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    const posts = () => api.calls.filter((c) => c.method === "POST");
    return {
      posts,
      answer: (response: Response) => {
        answer(response);
      },
    };
  }

  it("sends one request for repeated Enter presses", async () => {
    const { posts, answer } = pendingLogin();
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), `${PASSWORD}{Enter}{Enter}{Enter}`);
    expect(posts()).toHaveLength(1);
    answer(json(200, { user: testUser }));
    await screen.findByRole("heading", { name: "Dashboard" });
    expect(posts()).toHaveLength(1);
  });

  it("sends one request for a double click", async () => {
    const { posts, answer } = pendingLogin();
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.dblClick(screen.getByRole("button", { name: "Log in" }));
    expect(posts()).toHaveLength(1);
    answer(json(200, { user: testUser }));
    await screen.findByRole("heading", { name: "Dashboard" });
  });

  it("ignores a second submit event even when it bypasses the button", async () => {
    const { posts, answer } = pendingLogin();
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    const form = screen.getByRole("button", { name: "Log in" }).closest("form");
    if (!form) throw new Error("login form not found");
    fireEvent.submit(form);
    fireEvent.submit(form);
    await waitFor(() => {
      expect(posts()).toHaveLength(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(posts()).toHaveLength(1);
    answer(json(200, { user: testUser }));
    await screen.findByRole("heading", { name: "Dashboard" });
  });

  it("allows a new attempt once the previous one failed", async () => {
    let attempt = 0;
    const { calls } = mockApi({
      ...signedOut,
      "POST /api/auth/login": () =>
        ++attempt === 1
          ? apiError(401, "UNAUTHORIZED", "Invalid email or password")
          : json(200, { user: testUser }),
    });
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong password");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await screen.findByRole("alert");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(2);
  });

  it("after wrong credentials: keeps the email, clears and focuses the password", async () => {
    mockApi({
      ...signedOut,
      "POST /api/auth/login": () => apiError(401, "UNAUTHORIZED", "Invalid email or password"),
    });
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong password");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Email")).toHaveValue("ada@example.com");
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Password")).toHaveFocus();
  });

  it("keeps the password after a network failure, so the user can just retry", async () => {
    mockApi(signedOut);
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Failed to fetch"));
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Password")).toHaveValue(PASSWORD);
  });

  it.each([
    ["success", () => json(200, { user: testUser })],
    ["failure", () => apiError(401, "UNAUTHORIZED", "Invalid email or password")],
  ])("leaves no password in the query cache after %s", async (_label, response) => {
    mockApi({ ...signedOut, "POST /api/auth/login": response });
    const { user, queryClient } = renderApp("/login");
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Log in" }));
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
    ).not.toContain(PASSWORD);
  });

  it("offers a show-password control", async () => {
    mockApi(signedOut);
    const { user } = renderApp("/login");
    await user.type(await screen.findByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });
});

describe("registration", () => {
  async function fillIn(user: ReturnType<typeof renderApp>["user"], password = PASSWORD) {
    await user.type(await screen.findByLabelText("Name"), " Ada Lovelace ");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), password);
    await user.click(screen.getByRole("button", { name: "Create account" }));
  }

  it("creates the account, signs in and opens the dashboard", async () => {
    const { calls } = mockApi({
      ...signedOut,
      "POST /api/auth/register": () => json(201, { user: testUser }),
    });
    const { user, location } = renderApp("/register");
    await fillIn(user);
    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(location()).toBe("/dashboard");
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      name: "Ada Lovelace",
      email: "ada@example.com",
      password: PASSWORD,
    });
  });

  it("enforces the password length before calling the API", async () => {
    const { calls } = mockApi(signedOut);
    const { user } = renderApp("/register");
    await fillIn(user, "short");
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "12 to 128 characters. Password must be at least 12 characters",
    );
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("offers a show-password control and sends one request for repeated Enter", async () => {
    let answer: (response: Response) => void = () => undefined;
    const { calls } = mockApi({
      ...signedOut,
      "POST /api/auth/register": () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    const { user, queryClient } = renderApp("/register");
    await user.type(await screen.findByLabelText("Name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
    await user.type(screen.getByLabelText("Password"), "{Enter}{Enter}");
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(1);
    answer(json(201, { user: testUser }));
    await screen.findByRole("heading", { name: "Dashboard" });
    await waitFor(() => {
      expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    });
  });

  it("shows a taken email on the email field", async () => {
    mockApi({
      ...signedOut,
      "POST /api/auth/register": () =>
        apiError(409, "CONFLICT", "An account with this email already exists", {
          fieldErrors: { email: ["An account with this email already exists"] },
        }),
    });
    const { user } = renderApp("/register");
    await fillIn(user);
    const email = screen.getByLabelText("Email");
    await waitFor(() => {
      expect(email).toHaveAccessibleDescription("An account with this email already exists");
    });
    expect(email).toHaveFocus();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows server validation errors on their fields", async () => {
    mockApi({
      ...signedOut,
      "POST /api/auth/register": () =>
        apiError(400, "VALIDATION_ERROR", "Invalid request", {
          formErrors: [],
          fieldErrors: { name: ["Name is required"] },
        }),
    });
    const { user } = renderApp("/register");
    await fillIn(user);
    await waitFor(() => {
      expect(screen.getByLabelText("Name")).toHaveAccessibleDescription("Name is required");
    });
  });
});

describe("logout", () => {
  it("logs out on the server, then reloads the login page", async () => {
    const { calls } = mockApi({
      ...signedIn,
      "POST /api/auth/logout": () => new Response(null, { status: 204 }),
    });
    const { user } = renderApp("/applications");
    await user.click(await screen.findByRole("button", { name: /account menu/ }));
    await user.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => {
      expect(hardNavigate).toHaveBeenCalledWith("/login");
    });
    expect(calls.some((c) => c.method === "POST" && c.path === "/api/auth/logout")).toBe(true);
  });

  it("stays signed in and says so when logout fails", async () => {
    vi.mocked(hardNavigate).mockClear();
    mockApi({
      ...signedIn,
      "POST /api/auth/logout": () => apiError(503, "SERVICE_UNAVAILABLE", "Database unavailable"),
    });
    const { user } = renderApp("/applications");
    await user.click(await screen.findByRole("button", { name: /account menu/ }));
    await user.click(screen.getByRole("button", { name: "Log out" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not log out");
    expect(hardNavigate).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Applications" })).toBeInTheDocument();
  });
});
