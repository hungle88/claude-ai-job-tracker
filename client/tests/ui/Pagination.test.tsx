import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { pageItems, Pagination } from "../../src/components/ui/Pagination";

function renderPagination(page: number, totalPages: number) {
  const router = createMemoryRouter(
    [
      {
        path: "/applications",
        element: (
          <Pagination
            page={page}
            totalPages={totalPages}
            hrefForPage={(n) => `/applications?status=APPLIED&page=${String(n)}`}
          />
        ),
      },
    ],
    { initialEntries: ["/applications"] },
  );
  render(<RouterProvider router={router} />);
}

describe("pageItems", () => {
  it.each([
    [1, 1, [1]],
    [1, 5, [1, 2, 3, 4, 5]],
    [4, 7, [1, 2, 3, 4, 5, 6, 7]],
    [1, 8, [1, 2, "gap", 8]],
    [1, 20, [1, 2, "gap", 20]],
    [5, 20, [1, "gap", 4, 5, 6, "gap", 20]],
    [3, 20, [1, 2, 3, 4, "gap", 20]],
    [20, 20, [1, "gap", 19, 20]],
    [18, 20, [1, "gap", 17, 18, 19, 20]],
  ])("page %i of %i → %j", (page, total, expected) => {
    expect(pageItems(page, total)).toEqual(expected);
  });
});

describe("Pagination", () => {
  it("is a labelled navigation landmark with the position in words", () => {
    renderPagination(5, 20);
    const nav = screen.getByRole("navigation", { name: "Pagination" });
    expect(within(nav).getByText("Page 5 of 20")).toBeInTheDocument();
  });

  it("marks the current page and links every page, keeping other URL parameters", () => {
    renderPagination(5, 20);
    const current = screen.getByRole("link", { name: "Page 5" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Page 4" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Page 20" })).toHaveAttribute(
      "href",
      "/applications?status=APPLIED&page=20",
    );
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/applications?status=APPLIED&page=4",
    );
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/applications?status=APPLIED&page=6",
    );
  });

  it("hides the gaps from screen readers", () => {
    renderPagination(5, 20);
    expect(screen.getAllByText("…")).toHaveLength(2);
    for (const gap of screen.getAllByText("…")) expect(gap).toHaveAttribute("aria-hidden", "true");
  });

  it("disables Previous on the first page and Next on the last, without links", () => {
    renderPagination(1, 3);
    expect(screen.queryByRole("link", { name: "Previous" })).not.toBeInTheDocument();
    expect(screen.getByText("Previous").closest("[aria-disabled]")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    renderPagination(3, 3);
    expect(screen.getAllByText("Next").at(-1)?.closest("[aria-disabled]")).not.toBeNull();
  });

  it("offers the last page from a page past the end", () => {
    renderPagination(9, 3);
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/applications?status=APPLIED&page=3",
    );
    expect(screen.getByText("Page 3 of 3")).toBeInTheDocument();
  });

  it("renders nothing for a single page or none", () => {
    renderPagination(1, 1);
    renderPagination(1, 0);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
