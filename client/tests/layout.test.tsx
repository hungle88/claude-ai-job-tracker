import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { hardNavigate } from "../src/lib/navigation";
import { mockApi, signedIn, testUser } from "./support/fakeApi";
import { renderApp } from "./support/renderApp";

vi.mock("../src/lib/navigation", () => ({ hardNavigate: vi.fn() }));

async function renderSignedIn(path = "/dashboard") {
  mockApi({ ...signedIn, "POST /api/auth/logout": () => new Response(null, { status: 204 }) });
  const app = renderApp(path);
  await screen.findByRole("heading", { level: 1 });
  return app;
}

describe("sidebar navigation", () => {
  it("lists every section, grouping the AI tools", async () => {
    await renderSignedIn();
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((l) => l.textContent),
    ).toEqual(["Dashboard", "Applications", "Resume analysis", "Cover letter"]);
    const aiGroup = within(nav).getByRole("list", { name: "AI tools" });
    expect(within(aiGroup).getAllByRole("link")).toHaveLength(2);
  });

  it("marks Applications current on its sub-pages", async () => {
    await renderSignedIn("/applications/new");
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Applications" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("can be reached with the skip link's target", async () => {
    await renderSignedIn();
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
      "href",
      "#main",
    );
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
  });
});

describe("user menu", () => {
  it("opens and closes with the mouse, showing the account details", async () => {
    const { user } = await renderSignedIn();
    const button = screen.getByRole("button", { name: /account menu/ });
    expect(button).toHaveAccessibleName(`${testUser.name}, account menu`);
    expect(button).toHaveAttribute("aria-expanded", "false");

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(testUser.email)).toBeVisible();

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(testUser.email)).not.toBeInTheDocument();
  });

  it("works from the keyboard and Escape returns focus to the button", async () => {
    const { user } = await renderSignedIn();
    const button = screen.getByRole("button", { name: /account menu/ });
    button.focus();
    await user.keyboard("{Enter}");
    await user.tab();
    expect(screen.getByRole("button", { name: "Log out" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("closes on a click outside", async () => {
    const { user } = await renderSignedIn();
    await user.click(screen.getByRole("button", { name: /account menu/ }));
    await user.click(screen.getByRole("heading", { level: 1 }));
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
  });

  it("closes when focus moves to another control", async () => {
    const { user } = await renderSignedIn();
    await user.click(screen.getByRole("button", { name: /account menu/ }));
    await user.tab({ shift: true }); // from the menu button back into the header
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
  });

  it("stays open when focus moves within it", async () => {
    const { user } = await renderSignedIn();
    await user.click(screen.getByRole("button", { name: /account menu/ }));
    await user.tab();
    expect(screen.getByRole("button", { name: "Log out" })).toHaveFocus();
  });

  it("logs out from the menu", async () => {
    const { user } = await renderSignedIn();
    await user.click(screen.getByRole("button", { name: /account menu/ }));
    await user.click(screen.getByRole("button", { name: "Log out" }));
    await waitFor(() => {
      expect(hardNavigate).toHaveBeenCalledWith("/login");
    });
  });
});

describe("mobile navigation", () => {
  it("opens a drawer with the navigation and closes when a page is chosen", async () => {
    const { user, location } = await renderSignedIn("/dashboard");
    const trigger = screen.getByRole("button", { name: "Open navigation" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    const drawer = screen.getByRole("dialog", { name: "Navigation" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const drawerNav = within(drawer).getByRole("navigation", { name: "Main" });
    expect(within(drawerNav).getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(within(drawerNav).getByRole("link", { name: "Cover letter" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Cover letter" })).toBeVisible();
    expect(location()).toBe("/ai/cover-letter");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the menu button", async () => {
    const { user } = await renderSignedIn();
    const trigger = screen.getByRole("button", { name: "Open navigation" });
    await user.click(trigger);
    expect(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
