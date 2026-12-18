import { APPLICATION_STATUSES, WORK_ARRANGEMENTS } from "./enums";
import type { ApplicationStatus, WorkArrangement } from "./enums";

// Mirror the server's list limits (server/src/modules/jobs/jobs.schemas.ts).
export const MAX_PAGE = 10_000;
export const MAX_SEARCH_LENGTH = 100;
export const PAGE_SIZES = [10, 20, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 20;

export type SortBy = "updatedAt" | "appliedDate" | "company";
export type SortOrder = "asc" | "desc";

/** Everything that selects which applications the list shows: the URL's state. */
export interface JobListParams {
  q: string;
  status: ApplicationStatus[];
  workArrangement: WorkArrangement[];
  sortBy: SortBy;
  sortOrder: SortOrder;
  page: number;
  pageSize: number;
}

function sortOption(sortBy: SortBy, sortOrder: SortOrder, label: string) {
  return { value: `${sortBy}-${sortOrder}`, label, sortBy, sortOrder };
}

export const SORT_OPTIONS = [
  sortOption("updatedAt", "desc", "Recently updated"),
  sortOption("updatedAt", "asc", "Least recently updated"),
  sortOption("appliedDate", "desc", "Applied date, newest first"),
  sortOption("appliedDate", "asc", "Applied date, oldest first"),
  sortOption("company", "asc", "Company, A to Z"),
  sortOption("company", "desc", "Company, Z to A"),
];

const SORT_FIELDS: readonly SortBy[] = ["updatedAt", "appliedDate", "company"];

/** The server's default order for each field: names A→Z, dates newest first. */
export function defaultSortOrder(sortBy: SortBy): SortOrder {
  return sortBy === "company" ? "asc" : "desc";
}

export const DEFAULT_LIST_PARAMS: JobListParams = {
  q: "",
  status: [],
  workArrangement: [],
  sortBy: "updatedAt",
  sortOrder: "desc",
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
};

/** `?page=` as a page number; anything missing or invalid means page 1. */
export function parsePage(value: string | null): number {
  if (value === null || !/^\d{1,5}$/.test(value)) return 1;
  const page = Number(value);
  return page >= 1 && page <= MAX_PAGE ? page : 1;
}

/** Known values from `?key=A,B` or `?key=A&key=B`, deduplicated, in the canonical order. */
function parseList<T extends string>(search: URLSearchParams, key: string, allowed: readonly T[]) {
  const given = new Set(search.getAll(key).flatMap((value) => value.split(",")));
  return allowed.filter((value) => given.has(value));
}

function isSortBy(value: string | null): value is SortBy {
  return SORT_FIELDS.some((field) => field === value);
}

/**
 * Reads the list state from the URL. Unknown or invalid values fall back to the defaults, so a
 * hand-edited link shows a list instead of a server validation error.
 */
export function parseListParams(search: URLSearchParams): JobListParams {
  const sortByValue = search.get("sortBy");
  const sortBy = isSortBy(sortByValue) ? sortByValue : DEFAULT_LIST_PARAMS.sortBy;
  const order = search.get("sortOrder");
  const pageSize = Number(search.get("pageSize"));
  return {
    q: (search.get("q") ?? "").trim().slice(0, MAX_SEARCH_LENGTH),
    status: parseList(search, "status", APPLICATION_STATUSES),
    workArrangement: parseList(search, "workArrangement", WORK_ARRANGEMENTS),
    sortBy,
    sortOrder: order === "asc" || order === "desc" ? order : defaultSortOrder(sortBy),
    page: parsePage(search.get("page")),
    pageSize: PAGE_SIZES.some((size) => size === pageSize) ? pageSize : DEFAULT_PAGE_SIZE,
  };
}

/** Commas stay readable (`status=APPLIED,OFFER`); everything else is percent-encoded. */
function serialize(entries: [string, string][]): string {
  return entries
    .map(([key, value]) => `${key}=${encodeURIComponent(value).replace(/%2C/gi, ",")}`)
    .join("&");
}

/** Search, filters and sort: shared by the page URL and the API request. */
function filterEntries(params: JobListParams): [string, string][] {
  const entries: [string, string][] = [];
  if (params.q) entries.push(["q", params.q]);
  if (params.status.length > 0) entries.push(["status", params.status.join(",")]);
  if (params.workArrangement.length > 0) {
    entries.push(["workArrangement", params.workArrangement.join(",")]);
  }
  if (params.sortBy !== DEFAULT_LIST_PARAMS.sortBy) entries.push(["sortBy", params.sortBy]);
  if (params.sortOrder !== defaultSortOrder(params.sortBy)) {
    entries.push(["sortOrder", params.sortOrder]);
  }
  return entries;
}

/** The page's query string, without defaults: `/applications` is the default list. */
export function toSearchString(params: JobListParams): string {
  const entries = filterEntries(params);
  if (params.page !== 1) entries.push(["page", String(params.page)]);
  if (params.pageSize !== DEFAULT_PAGE_SIZE) entries.push(["pageSize", String(params.pageSize)]);
  return serialize(entries);
}

/** The API's query string: page and pageSize always, everything else only when set. */
export function toApiQuery(params: JobListParams): string {
  return serialize([
    ...filterEntries(params),
    ["page", String(params.page)],
    ["pageSize", String(params.pageSize)],
  ]);
}

/** A search or filter narrows the list (sort and page size don't). */
export function hasFilters(params: JobListParams): boolean {
  return params.q !== "" || params.status.length > 0 || params.workArrangement.length > 0;
}
