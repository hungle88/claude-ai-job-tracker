import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { Alert } from "../../components/ui/Alert";
import { buttonClasses } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Pagination } from "../../components/ui/Pagination";
import { usePageTitle } from "../../lib/usePageTitle";
import { jobsListQuery, MAX_PAGE } from "./api";
import { ApplicationsTable } from "./ApplicationsTable";
import { ApplicationsTableSkeleton } from "./ApplicationsTableSkeleton";
import { useNotice } from "./notice";

/** `?page=` as a page number; anything missing or invalid means page 1. */
export function parsePage(value: string | null): number {
  if (value === null || !/^\d{1,5}$/.test(value)) return 1;
  const page = Number(value);
  return page >= 1 && page <= MAX_PAGE ? page : 1;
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
  const page = parsePage(searchParams.get("page"));
  const query = useQuery(jobsListQuery(page));
  const [notice, dismissNotice] = useNotice();

  /** Keeps other URL parameters; page 1 is the plain URL. */
  const hrefForPage = (target: number) => {
    const params = new URLSearchParams(searchParams);
    if (target === 1) params.delete("page");
    else params.set("page", String(target));
    const search = params.toString();
    return search ? `/applications?${search}` : "/applications";
  };

  const retry = () => {
    void query.refetch();
  };

  // An errored page never carries the previous page's placeholder data (TanStack Query drops
  // it), so `data` is always the page in the URL.
  const { data } = query;
  const total = data?.meta.total;

  let content;
  if (query.isPending) {
    content = <ApplicationsTableSkeleton />;
  } else if (!data) {
    content = (
      <ErrorAlert title="Could not load your applications" error={query.error} onRetry={retry} />
    );
  } else if (data.meta.total === 0) {
    content = (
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
        description={`Your applications fill ${String(data.meta.totalPages)} pages.`}
        action={
          <Link
            to={hrefForPage(data.meta.totalPages)}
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
        />
        <Pagination
          page={data.meta.page}
          totalPages={data.meta.totalPages}
          hrefForPage={hrefForPage}
          label="Applications pages"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Applications</h1>
          <p className="mt-1 text-sm text-slate-700">
            {total === undefined
              ? "Every job you are tracking."
              : `${String(total)} ${total === 1 ? "application" : "applications"}`}
          </p>
        </div>
        <AddApplicationLink />
      </div>
      {notice && <Alert tone="success" title={notice} onDismiss={dismissNotice} />}
      {content}
    </div>
  );
}
