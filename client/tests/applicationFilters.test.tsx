import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SEARCH_DELAY_MS } from "../src/features/applications/SearchField";
import { json, mockApi, signedIn } from "./support/fakeApi";
import type { ApiCall } from "./support/fakeApi";
import { listUrl, makeJob, makePage } from "./support/jobs";
import { renderApp } from "./support/renderApp";

type Routes = Record<string, () => Response | Promise<Response>>;

const acme = makeJob({ company: "Acme Robotics", jobTitle: "Frontend Engineer" });
const bluefin = makeJob({ company: "Bluefin", jobTitle: "Data Engineer" });
const page =
  (...jobs: ReturnType<typeof makeJob>[]) =>
  () =>
    json(200, makePage(jobs));

/** The default list has two applications; `routes` add the filtered answers. */
function openList(routes: Routes = {}, path = "/applications") {
  const api = mockApi({ ...signedIn, [listUrl()]: page(acme, bluefin), ...routes });
  return { ...api, ...renderApp(path) };
}

const jobsRequests = (calls: ApiCall[]) =>
  calls.filter((c) => c.path.startsWith("/api/jobs")).map((c) => c.path);
const searchBox = () => screen.getByRole("textbox", { name: "Search" });
const openFilters = async (user: ReturnType<typeof renderApp>["user"]) => {
  await user.click(screen.getByRole("button", { name: /^Filters/ }));
};

describe("search", () => {
  it("searches once typing pauses, not on every key", async () => {
    const { calls, user, location } = openList({ [listUrl(1, { q: "acme" })]: page(acme) });
    await screen.findByRole("rowheader", { name: "Bluefin" });

    await user.type(searchBox(), "acme");
    await waitFor(() => {
      expect(screen.queryByRole("rowheader", { name: "Bluefin" })).not.toBeInTheDocument();
    });
    expect(location()).toBe("/applications?q=acme");
    expect(screen.getByText("1 application matches")).toBeVisible();

    await new Promise((resolve) => setTimeout(resolve, SEARCH_DELAY_MS + 100));
    expect(jobsRequests(calls)).toEqual([
      "/api/jobs?page=1&pageSize=20",
      "/api/jobs?q=acme&page=1&pageSize=20",
    ]);
  });

  it("searches at once on Enter", async () => {
    const { calls, user } = openList({ [listUrl(1, { q: "blue" })]: page(bluefin) });
    await screen.findByRole("rowheader", { name: "Bluefin" });
    await user.type(searchBox(), "blue{Enter}");
    // Well before the pause would have run the search.
    await waitFor(
      () => {
        expect(jobsRequests(calls)).toContain("/api/jobs?q=blue&page=1&pageSize=20");
      },
      { timeout: SEARCH_DELAY_MS / 3 },
    );
  });

  it("does not add a history entry per search, and returns to page 1", async () => {
    const { user, router, location } = openList(
      {
        [listUrl(2)]: () => json(200, makePage([bluefin], 2, 21)),
        [listUrl(1, { q: "acme" })]: page(acme),
      },
      "/applications?page=2",
    );
    await screen.findByRole("rowheader", { name: "Bluefin" });
    await user.type(searchBox(), "acme{Enter}");
    await waitFor(() => {
      expect(location()).toBe("/applications?q=acme");
    });
    expect(router.state.historyAction).toBe("REPLACE");
  });

  it("shows the URL's search, and follows Back", async () => {
    const { user, router } = openList(
      {
        [listUrl(1, { q: "acme" })]: page(acme),
        [listUrl(1, { q: "acme", status: "OFFER" })]: page(),
      },
      "/applications?q=acme",
    );
    expect(await screen.findByRole("rowheader", { name: "Acme Robotics" })).toBeVisible();
    expect(searchBox()).toHaveValue("acme");

    await openFilters(user);
    await user.click(screen.getByRole("checkbox", { name: "Offer" }));
    await screen.findByRole("heading", { name: "No applications match your search and filters" });
    await user.clear(searchBox());
    await waitFor(() => {
      expect(router.state.location.search).toBe("?status=OFFER");
    });

    await router.navigate(-1); // back to ?q=acme
    await waitFor(() => {
      expect(searchBox()).toHaveValue("acme");
    });
  });

  it("clears the search with the × button and keeps focus in the field", async () => {
    const { user, location } = openList(
      { [listUrl(1, { q: "acme" })]: page(acme) },
      "/applications?q=acme",
    );
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(searchBox()).toHaveValue("");
    expect(searchBox()).toHaveFocus();
    await screen.findByRole("rowheader", { name: "Bluefin" });
    expect(location()).toBe("/applications");
  });
});

describe("filters", () => {
  it("filters by status and work arrangement, combining values", async () => {
    const { calls, user, location } = openList({
      [listUrl(1, { status: "APPLIED" })]: page(acme),
      [listUrl(1, { status: "APPLIED,INTERVIEW" })]: page(acme, bluefin),
      [listUrl(1, { status: "APPLIED,INTERVIEW", workArrangement: "REMOTE" })]: page(bluefin),
    });
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    await openFilters(user);
    const status = screen.getByRole("group", { name: "Status" });

    await user.click(within(status).getByRole("checkbox", { name: "Applied" }));
    await waitFor(() => {
      expect(location()).toBe("/applications?status=APPLIED");
    });
    await user.click(within(status).getByRole("checkbox", { name: "Interview" }));
    await user.click(
      within(screen.getByRole("group", { name: "Work arrangement" })).getByRole("checkbox", {
        name: "Remote",
      }),
    );
    await waitFor(() => {
      expect(location()).toBe("/applications?status=APPLIED,INTERVIEW&workArrangement=REMOTE");
    });
    expect(await screen.findByText("1 application matches")).toBeVisible();
    expect(screen.getByRole("button", { name: "Filters (3)" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(jobsRequests(calls)).toContain(
      "/api/jobs?status=APPLIED,INTERVIEW&workArrangement=REMOTE&page=1&pageSize=20",
    );
  });

  it("unchecking a filter removes it", async () => {
    const { user, location } = openList(
      { [listUrl(1, { status: "OFFER" })]: page(acme) },
      "/applications?status=OFFER",
    );
    // A link that already filters opens the panel, so the reason for the results is visible.
    const offer = await screen.findByRole("checkbox", { name: "Offer" });
    expect(offer).toBeChecked();
    await user.click(offer);
    await waitFor(() => {
      expect(location()).toBe("/applications");
    });
    expect(offer).not.toBeChecked();
  });

  it("shows a no-matches state with Clear filters, distinct from having no applications", async () => {
    const { user, location } = openList(
      { [listUrl(1, { status: "WITHDRAWN" })]: page() },
      "/applications?status=WITHDRAWN",
    );
    expect(
      await screen.findByRole("heading", { name: "No applications match your search and filters" }),
    ).toBeVisible();
    expect(screen.getByText("0 applications match")).toBeVisible();
    const emptyState = screen.getByRole("heading", { name: /No applications match/ }).parentElement;
    if (!emptyState) throw new Error("empty state not found");
    await user.click(within(emptyState).getByRole("button", { name: "Clear filters" }));
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    expect(location()).toBe("/applications");
  });

  it("returns to page 1 when a filter changes", async () => {
    const { user, location } = openList(
      {
        [listUrl(2)]: () => json(200, makePage([bluefin], 2, 21)),
        [listUrl(1, { workArrangement: "HYBRID" })]: page(acme),
      },
      "/applications?page=2",
    );
    await screen.findByRole("rowheader", { name: "Bluefin" });
    await openFilters(user);
    await user.click(screen.getByRole("checkbox", { name: "Hybrid" }));
    await waitFor(() => {
      expect(location()).toBe("/applications?workArrangement=HYBRID");
    });
  });

  it("drops invalid values from a hand-edited link instead of failing", async () => {
    const { calls } = openList(
      { [listUrl(1, { status: "OFFER" })]: page(acme) },
      "/applications?status=OFFER,NOPE&workArrangement=MOON&pageSize=7&sortBy=salary",
    );
    expect(await screen.findByRole("rowheader", { name: "Acme Robotics" })).toBeVisible();
    expect(jobsRequests(calls)).toEqual(["/api/jobs?status=OFFER&page=1&pageSize=20"]);
  });
});

describe("clear filters", () => {
  it("clears search and filters, keeps sort and page size, and focuses the search", async () => {
    const { user, location } = openList(
      {
        [listUrl(1, { q: "acme", status: "APPLIED", sortBy: "company" }, 50)]: page(acme),
        [listUrl(1, { sortBy: "company" }, 50)]: page(acme, bluefin),
      },
      "/applications?q=acme&status=APPLIED&sortBy=company&pageSize=50",
    );
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    await waitFor(() => {
      expect(location()).toBe("/applications?sortBy=company&pageSize=50");
    });
    expect(searchBox()).toHaveValue("");
    expect(searchBox()).toHaveFocus();
    expect(screen.getByRole("checkbox", { name: "Applied" })).not.toBeChecked();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
    expect(await screen.findByRole("rowheader", { name: "Bluefin" })).toBeVisible();
  });

  it("is hidden when nothing narrows the list", async () => {
    openList();
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });
});

describe("sorting", () => {
  it.each([
    ["Least recently updated", { sortOrder: "asc" }, "/applications?sortOrder=asc", undefined],
    [
      "Applied date, newest first",
      { sortBy: "appliedDate" },
      "/applications?sortBy=appliedDate",
      ["Applied", "descending"],
    ],
    [
      "Applied date, oldest first",
      { sortBy: "appliedDate", sortOrder: "asc" },
      "/applications?sortBy=appliedDate&sortOrder=asc",
      ["Applied", "ascending"],
    ],
    [
      "Company, A to Z",
      { sortBy: "company" },
      "/applications?sortBy=company",
      ["Company", "ascending"],
    ],
    [
      "Company, Z to A",
      { sortBy: "company", sortOrder: "desc" },
      "/applications?sortBy=company&sortOrder=desc",
      ["Company", "descending"],
    ],
  ] as const)(
    "%s sends the right order and marks the column",
    async (label, filters, url, sorted) => {
      const { user, location } = openList({ [listUrl(1, filters)]: page(bluefin, acme) });
      await screen.findByRole("rowheader", { name: "Acme Robotics" });
      expect(screen.getByRole("combobox", { name: "Sort by" })).toHaveDisplayValue(
        "Recently updated",
      );

      await user.selectOptions(screen.getByRole("combobox", { name: "Sort by" }), label);
      await waitFor(() => {
        expect(location()).toBe(url);
      });
      await waitFor(() => {
        const rows = screen.getAllByRole("rowheader").map((th) => th.textContent);
        expect(rows).toEqual(["Bluefin", "Acme Robotics"]);
      });
      const sortedHeaders = screen
        .getAllByRole("columnheader")
        .filter((th) => th.hasAttribute("aria-sort"))
        .map((th) => [th.textContent, th.getAttribute("aria-sort")]);
      expect(sortedHeaders).toEqual(sorted ? [sorted] : []);
    },
  );
});

describe("pagination", () => {
  const pageOne = Array.from({ length: 10 }, (_, i) =>
    makeJob({ company: `Company ${String(i + 1)}` }),
  );
  const pageTwo = [makeJob({ company: "Company 11" })];

  it("keeps every filter on Previous and Next", async () => {
    const filters = { q: "co", status: "APPLIED", sortBy: "company" };
    const { user, location } = openList(
      {
        [listUrl(1, filters, 10)]: () => json(200, makePage(pageOne, 1, 11, 10)),
        [listUrl(2, filters, 10)]: () => json(200, makePage(pageTwo, 2, 11, 10)),
      },
      "/applications?q=co&status=APPLIED&sortBy=company&pageSize=10",
    );
    await screen.findByRole("rowheader", { name: "Company 1" });
    const nav = screen.getByRole("navigation", { name: "Applications pages" });
    await user.click(within(nav).getByRole("link", { name: "Next" }));

    expect(await screen.findByRole("rowheader", { name: "Company 11" })).toBeVisible();
    expect(location()).toBe("/applications?q=co&status=APPLIED&sortBy=company&page=2&pageSize=10");
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/applications?q=co&status=APPLIED&sortBy=company&pageSize=10",
    );
  });

  it("changes the page size and returns to page 1", async () => {
    const { calls, user, location } = openList(
      {
        [listUrl(2)]: () => json(200, makePage([bluefin], 2, 21)),
        [listUrl(1, {}, 50)]: page(acme, bluefin),
      },
      "/applications?page=2",
    );
    await screen.findByRole("rowheader", { name: "Bluefin" });
    const size = screen.getByRole("combobox", { name: "Rows per page" });
    expect(size).toHaveDisplayValue("20");
    expect(
      within(size)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["10", "20", "50", "100"]);

    await user.selectOptions(size, "50");
    await waitFor(() => {
      expect(location()).toBe("/applications?pageSize=50");
    });
    expect(await screen.findByRole("rowheader", { name: "Acme Robotics" })).toBeVisible();
    expect(jobsRequests(calls)).toContain("/api/jobs?page=1&pageSize=50");
  });
});

describe("obsolete requests", () => {
  it("cancels the request for filters that are no longer selected", async () => {
    const { calls, user } = openList({
      [listUrl(1, { status: "SAVED" })]: () => new Promise<Response>(() => undefined),
      [listUrl(1, { status: "SAVED,APPLIED" })]: page(acme),
    });
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    await openFilters(user);
    await user.click(screen.getByRole("checkbox", { name: "Saved" }));
    await waitFor(() => {
      expect(jobsRequests(calls)).toContain("/api/jobs?status=SAVED&page=1&pageSize=20");
    });
    await user.click(screen.getByRole("checkbox", { name: "Applied" }));

    await screen.findByText("1 application matches");
    const obsolete = calls.find((c) => c.path === "/api/jobs?status=SAVED&page=1&pageSize=20");
    expect(obsolete?.signal?.aborted).toBe(true);
    const current = calls.find(
      (c) => c.path === "/api/jobs?status=SAVED,APPLIED&page=1&pageSize=20",
    );
    expect(current?.signal?.aborted).toBe(false);
  });

  it("keeps the current rows, marked busy, while new results load", async () => {
    let answer: (response: Response) => void = () => undefined;
    const { user } = openList({
      [listUrl(1, { workArrangement: "ONSITE" })]: () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    await openFilters(user);
    await user.click(screen.getByRole("checkbox", { name: "On-site" }));
    await waitFor(() => {
      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    });
    expect(screen.getByRole("rowheader", { name: "Bluefin" })).toBeVisible();
    answer(json(200, makePage([acme])));
    await waitFor(() => {
      expect(screen.queryByRole("rowheader", { name: "Bluefin" })).not.toBeInTheDocument();
    });
  });
});

describe("keyboard", () => {
  it("reaches every control in order and filters without a mouse", async () => {
    const { user, location } = openList({ [listUrl(1, { status: "SAVED" })]: page(acme) });
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    searchBox().focus();

    await user.tab();
    expect(screen.getByRole("combobox", { name: "Sort by" })).toHaveFocus();
    await user.tab();
    const filters = screen.getByRole("button", { name: "Filters" });
    expect(filters).toHaveFocus();
    expect(filters).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("checkbox", { name: "Saved" })).not.toBeInTheDocument(); // hidden

    await user.keyboard("{Enter}");
    expect(filters).toHaveAttribute("aria-expanded", "true");
    await user.tab();
    expect(screen.getByRole("checkbox", { name: "Saved" })).toHaveFocus();
    await user.keyboard(" ");
    await waitFor(() => {
      expect(location()).toBe("/applications?status=SAVED");
    });
    expect(screen.getByRole("checkbox", { name: "Saved" })).toHaveFocus();
  });

  it("guards against a search longer than the server accepts", async () => {
    openList();
    await screen.findByRole("rowheader", { name: "Acme Robotics" });
    expect(searchBox()).toHaveAttribute("maxlength", "100");
  });
});
