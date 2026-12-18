import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/api/http";
import { mockApi, signedIn } from "./support/fakeApi";
import { renderApp } from "./support/renderApp";

const pageError = vi.hoisted(() => ({ current: new Error("boom: internal detail") }));

vi.mock("../src/features/dashboard/DashboardPage", () => ({
  DashboardPage: () => {
    throw pageError.current;
  },
}));

describe("route errors", () => {
  it("replaces only the crashed page, keeping navigation, and hides the error text", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined); // React logs the crash
    pageError.current = new Error("boom: internal detail");
    mockApi(signedIn);
    const { user } = renderApp("/dashboard");

    const alert = await screen.findByRole("alert");
    expect(within(alert).getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    expect(alert).toHaveTextContent("Reloading usually fixes it");
    expect(alert).not.toHaveTextContent("internal detail");
    expect(within(alert).getByRole("button", { name: "Reload page" })).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Main" });
    await user.click(within(nav).getByRole("link", { name: "Applications" }));
    expect(await screen.findByRole("heading", { name: "Applications" })).toBeInTheDocument();
  });

  it("shows the user-safe message for a thrown ApiError", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    pageError.current = new ApiError(0, "NETWORK_ERROR", "x");
    mockApi(signedIn);
    renderApp("/dashboard");
    expect(await screen.findByRole("alert")).toHaveTextContent(/unable to reach the server/i);
  });

  it("shows not found for a thrown 404", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    pageError.current = new ApiError(404, "NOT_FOUND", "Job application not found");
    mockApi(signedIn);
    renderApp("/dashboard");
    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
  });
});
