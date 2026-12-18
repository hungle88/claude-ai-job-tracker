import { useCallback, useMemo, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { Alert } from "../../components/ui/Alert";
import { Button, buttonClasses } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Pagination } from "../../components/ui/Pagination";
import { Select } from "../../components/ui/Select";
import { usePageTitle } from "../../lib/usePageTitle";
import { jobsListQuery } from "./api";
import { ApplicationsTable } from "./ApplicationsTable";
import type { SortedColumn } from "./ApplicationsTable";
import { ApplicationsTableSkeleton } from "./ApplicationsTableSkeleton";
import { ApplicationsToolbar } from "./ApplicationsToolbar";
import type { ListUpdate } from "./ApplicationsToolbar";
import { hasFilters, PAGE_SIZES, parseListParams, toSearchString } from "./listParams";
import type { JobListParams } from "./listParams";
import { useNotice } from "./notice";

const PAGE_SIZE_OPTIONS = PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }));

function hrefFor(params: JobListParams): string {
  const search = toSearchString(params);
  return search ? `/applications?${search}` : "/applications";
}

function sortedColumn({ sortBy, sortOrder }: JobListParams): SortedColumn | undefined {
  const direction = sortOrder === "asc" ? "ascending" : "descending";
  if (sortBy === "company") return { column: "Company", direction };
  if (sortBy === "appliedDate") return { column: "Applied", direction };
  return undefined; // "updated" isn't a column
}

function AddApplicationLink() {
  return (
    <Link to="/applications/new" className={buttonClasses()}>
      Add application
    </Link>
  );
}

export function ApplicationsPage() {
  usePageTitle("Applications");
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const params = useMemo(() => parseListParams(searchParams), [searchParams]);
  const query = useQuery(jobsListQuery(params));
  const [notice, dismissNotice] = useNotice();
  const searchRef = useRef<HTMLInputElement>(null);
  const filtered = hasFilters(params);

  /** Any change other than the page itself starts again from page 1. */
  const update = useCallback(
    (changes: ListUpdate, options?: { replace?: boolean }) => {
      void navigate(hrefFor({ ...params, ...changes, page: 1 }), { replace: options?.replace });
    },
    [navigate, params],
  );

  const clearFilters = () => {
    update({ q: "", status: [], workArrangement: [] });
    searchRef.current?.focus();
  };

  const retry = () => {
    void query.refetch();
  };

  // An errored page never carries the previous page's placeholder data (TanStack Query drops
  // it), so `data` is always the page in the URL.
  const { data } = query;
  const total = data?.meta.total;
  const noApplicationsAtAll = total === 0 && !filtered;

  let content;
  if (query.isPending) {
    content = <ApplicationsTableSkeleton />;
  } else if (!data) {
    content = (
      <ErrorAlert title="Could not load your applications" error={query.error} onRetry={retry} />
    );
  } else if (data.meta.total === 0) {
    content = filtered ? (
      <EmptyState
        title="No applications match your search and filters"
        description="Try a different search, or clear the filters to see every application."
        action={
          <Button variant="secondary" onClick={clearFilters}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState
        title="No applications yet"
        description="Add the jobs you have applied for, or plan to, and track each one here."
        action={<AddApplicationLink />}
      />
    );
  } else if (data.data.length === 0) {
    content = (
      <EmptyState
        title="There are no applications on this page"
        description={`These results fill ${String(data.meta.totalPages)} ${data.meta.totalPages === 1 ? "page" : "pages"}.`}
        action={
          <Link
            to={hrefFor({ ...params, page: data.meta.totalPages })}
            className={buttonClasses({ variant: "secondary" })}
          >
            Go to the last page
          </Link>
        }
      />
    );
  } else {
    content = (
      <div className="space-y-4">
        {query.isError && (
          <ErrorAlert
            title="Could not refresh your applications"
            error={query.error}
            onRetry={retry}
          />
        )}
        <ApplicationsTable
          jobs={data.data}
          caption={`Job applications, page ${String(data.meta.page)} of ${String(data.meta.totalPages)}`}
          busy={query.isPlaceholderData}
          sorted={sortedColumn(params)}
        />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Select
            label="Rows per page"
            className="w-36"
            options={PAGE_SIZE_OPTIONS}
            value={String(params.pageSize)}
            onChange={(event) => {
              update({ pageSize: Number(event.target.value) });
            }}
          />
          <Pagination
            page={data.meta.page}
            totalPages={data.meta.totalPages}
            hrefForPage={(page) => hrefFor({ ...params, page })}
            label="Applications pages"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Applications</h1>
          {/* A live region: the new count is announced when a search or filter settles. */}
          <p role="status" className="mt-1 text-sm text-slate-700">
            {total === undefined
              ? "Every job you are tracking."
              : `${String(total)} ${total === 1 ? "application" : "applications"}${filtered ? (total === 1 ? " matches" : " match") : ""}`}
          </p>
        </div>
        <AddApplicationLink />
      </div>
      {notice && <Alert tone="success" title={notice} onDismiss={dismissNotice} />}
      {!noApplicationsAtAll && (
        <ApplicationsToolbar
          params={params}
          onChange={update}
          onClear={clearFilters}
          searchRef={searchRef}
        />
      )}
      {content}
    </div>
  );
}
