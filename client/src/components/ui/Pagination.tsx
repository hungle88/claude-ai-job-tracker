import { Link } from "react-router";
import { cx, FOCUS_RING } from "./cx";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

export type PageItem = number | "gap";

const SHOW_ALL_UP_TO = 7;

/**
 * Pages to show: all of them when there are few; otherwise the first, the last, and the current
 * page with one neighbour each side. A gap of exactly one page shows that page instead of "…".
 */
export function pageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= SHOW_ALL_UP_TO) {
    return Array.from({ length: Math.max(totalPages, 0) }, (_, i) => i + 1);
  }
  const wanted = [1, page - 1, page, page + 1, totalPages].filter((n) => n >= 1 && n <= totalPages);
  const pages = [...new Set(wanted)].sort((a, b) => a - b);
  const items: PageItem[] = [];
  for (const n of pages) {
    const previous = items.at(-1);
    if (typeof previous === "number" && n - previous === 2) items.push(previous + 1);
    else if (typeof previous === "number" && n - previous > 2) items.push("gap");
    items.push(n);
  }
  return items;
}

interface PaginationProps {
  page: number;
  totalPages: number;
  /** URL for a page; lists keep their state in the URL, so pages are real links. */
  hrefForPage: (page: number) => string;
  label?: string;
}

const ITEM =
  "inline-flex min-w-9 items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-medium";
const LINK = cx(ITEM, "text-slate-700 hover:bg-slate-100", FOCUS_RING);
const DISABLED = cx(ITEM, "cursor-not-allowed text-slate-500");

export function Pagination({
  page,
  totalPages,
  hrefForPage,
  label = "Pagination",
}: PaginationProps) {
  if (totalPages <= 1) return null;
  const previous = Math.min(page - 1, totalPages); // past the end, "Previous" goes to the last page
  const next = page + 1;

  return (
    <nav aria-label={label} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-700">
        Page {Math.min(page, totalPages)} of {totalPages}
      </p>
      <ul className="flex flex-wrap items-center gap-1">
        <li>
          {previous >= 1 ? (
            <Link to={hrefForPage(previous)} rel="prev" className={LINK}>
              <ChevronLeftIcon className="size-4" />
              Previous
            </Link>
          ) : (
            <span aria-disabled="true" className={DISABLED}>
              <ChevronLeftIcon className="size-4" />
              Previous
            </span>
          )}
        </li>
        {pageItems(page, totalPages).map((item, index) =>
          item === "gap" ? (
            <li
              key={`gap-${String(index)}`}
              aria-hidden="true"
              className={cx(ITEM, "text-slate-600")}
            >
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                to={hrefForPage(item)}
                aria-label={`Page ${String(item)}`}
                aria-current={item === page ? "page" : undefined}
                className={cx(
                  LINK,
                  item === page && "bg-indigo-700 text-white hover:bg-indigo-800 hover:text-white",
                )}
              >
                {item}
              </Link>
            </li>
          ),
        )}
        <li>
          {next <= totalPages ? (
            <Link to={hrefForPage(next)} rel="next" className={LINK}>
              Next
              <ChevronRightIcon className="size-4" />
            </Link>
          ) : (
            <span aria-disabled="true" className={DISABLED}>
              Next
              <ChevronRightIcon className="size-4" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
