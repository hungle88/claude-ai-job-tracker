import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { announceAuthChange, connectAuthSync } from "../src/features/auth/authChannel";
import { SESSION_QUERY_KEY } from "../src/features/auth/cache";
import { createQueryClient } from "../src/lib/queryClient";
import { apiError, json, mockApi, signedIn, testUser } from "./support/fakeApi";
import { FakeBroadcastChannel } from "./support/fakeBroadcastChannel";
import { renderApp } from "./support/renderApp";

vi.mock("../src/lib/navigation", () => ({ hardNavigate: vi.fn() }));

/** Another tab: a channel on the same name that records what it hears. */
function otherTab() {
  const channel = new FakeBroadcastChannel("claude-ai-job-tracker-auth");
  const heard: unknown[] = [];
  channel.addEventListener("message", (event) => heard.push(event.data));
  return { channel, heard };
}

beforeEach(() => {
  FakeBroadcastChannel.reset();
  vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
});

afterEach(() => {
  FakeBroadcastChannel.reset();
});

describe("telling other tabs", () => {
  it("announces a login", async () => {
    mockApi({
      "GET /api/auth/me": () => apiError(401, "UNAUTHORIZED", "Authentication required"),
      "POST /api/auth/login": () => json(200, { user: testUser }),
    });
    const tab = otherTab();
    const { user, queryClient } = renderApp("/login");
    connectAuthSync(queryClient);
    await user.type(await screen.findByLabelText("Email"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await screen.findByRole("heading", { name: "Dashboard" });
    await waitFor(() => {
      expect(tab.heard).toEqual([{ type: "auth-changed" }]);
    });
  });

  it("announces a logout", async () => {
    mockApi({ ...signedIn, "POST /api/auth/logout": () => new Response(null, { status: 204 }) });
    const tab = otherTab();
    const { user, queryClient } = renderApp("/dashboard");
    connectAuthSync(queryClient);
    await user.click(await screen.findByRole("button", { name: /account menu/ }));
    await user.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => {
      expect(tab.heard).toEqual([{ type: "auth-changed" }]);
    });
  });

  it("does not hear its own announcements", async () => {
    mockApi(signedIn);
    const queryClient = createQueryClient();
    connectAuthSync(queryClient);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    announceAuthChange(queryClient);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe("hearing from other tabs", () => {
  it("drops cached data and goes to log in when another tab logged out", async () => {
    let signedInNow = true;
    mockApi({
      "GET /api/auth/me": () =>
        signedInNow
          ? json(200, { user: testUser })
          : apiError(401, "UNAUTHORIZED", "Authentication required"),
    });
    const tab = otherTab();
    const { queryClient, location } = renderApp("/applications");
    connectAuthSync(queryClient);
    await screen.findByRole("heading", { name: "Applications" });
    queryClient.setQueryData(["jobs", "list"], { data: ["private"] });

    signedInNow = false;
    tab.channel.postMessage({ type: "auth-changed" });

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
    expect(location()).toBe("/login?redirectTo=%2Fapplications");
    expect(queryClient.getQueryData(["jobs", "list"])).toBeUndefined();
  });

  it("leaves the login page when another tab signed in", async () => {
    let signedInNow = false;
    mockApi({
      "GET /api/auth/me": () =>
        signedInNow
          ? json(200, { user: testUser })
          : apiError(401, "UNAUTHORIZED", "Authentication required"),
    });
    const tab = otherTab();
    const { queryClient, location } = renderApp("/login");
    connectAuthSync(queryClient);
    await screen.findByRole("heading", { name: "Log in" });

    signedInNow = true;
    tab.channel.postMessage({ type: "auth-changed" });

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(location()).toBe("/dashboard");
  });

  it("ignores messages that aren't auth changes", async () => {
    mockApi(signedIn);
    const tab = otherTab();
    const queryClient = createQueryClient();
    connectAuthSync(queryClient);
    queryClient.setQueryData(SESSION_QUERY_KEY, testUser);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    tab.channel.postMessage({ type: "something-else" });
    tab.channel.postMessage("auth-changed");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("stops listening after disconnecting", async () => {
    mockApi(signedIn);
    const tab = otherTab();
    const queryClient = createQueryClient();
    const disconnect = connectAuthSync(queryClient);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    disconnect();
    tab.channel.postMessage({ type: "auth-changed" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe("without BroadcastChannel", () => {
  it("does nothing, and announcing doesn't throw", () => {
    vi.stubGlobal("BroadcastChannel", undefined);
    const queryClient = createQueryClient();
    const disconnect = connectAuthSync(queryClient);
    expect(() => {
      announceAuthChange(queryClient);
      disconnect();
    }).not.toThrow();
  });
});
