import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { ApiError } from "../../api/http";
import { ErrorAlert } from "../../components/ErrorAlert";
import { Alert } from "../../components/ui/Alert";
import { buttonClasses } from "../../components/ui/Button";
import { cx, FOCUS_RING } from "../../components/ui/cx";
import { ChevronLeftIcon } from "../../components/ui/icons";
import { Skeleton } from "../../components/ui/Skeleton";
import { usePageTitle } from "../../lib/usePageTitle";
import { NotFoundContent } from "../../pages/NotFoundPage";
import { jobQuery } from "./api";
import { ApplicationDetails } from "./ApplicationDetails";
import { ApplicationNotFound } from "./ApplicationNotFound";
import { DeleteApplication } from "./DeleteApplication";
import { useJobIdParam } from "./jobId";
import { useNotice } from "./notice";
import { StatusBadge } from "./StatusBadge";

export function BackToApplications() {
  return (
    <Link
      to="/applications"
      className={cx(
        "inline-flex items-center gap-1 rounded-sm text-sm font-medium text-slate-700 hover:text-slate-900",
        FOCUS_RING,
      )}
    >
      <ChevronLeftIcon className="size-4" />
      Applications
    </Link>
  );
}

/** Loading placeholder for a single application. */
export function ApplicationSkeleton({ label }: { label: string }) {
  return (
    <div className="space-y-4">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-hidden="true" className="space-y-3 rounded-lg border border-slate-200 bg-white p-6">
        <Skeleton className="w-40" />
        <Skeleton className="w-64" />
        <Skeleton className="w-52" />
      </div>
    </div>
  );
}

export function ApplicationDetailPage() {
  const id = useJobIdParam();
  if (id === null) return <NotFoundContent />;
  return <ApplicationDetail id={id} />;
}

function ApplicationDetail({ id }: { id: string }) {
  const query = useQuery(jobQuery(id));
  const [notice, dismissNotice] = useNotice();
  const job = query.data;
  usePageTitle(job ? `${job.jobTitle} at ${job.company}` : "Application details");

  if (query.error instanceof ApiError && query.error.status === 404) {
    return <ApplicationNotFound />;
  }

  if (!job) {
    return (
      <div className="space-y-6">
        <BackToApplications />
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Application details</h1>
        {query.isError ? (
          <ErrorAlert
            title="Could not load this application"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <ApplicationSkeleton label="Loading application" />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BackToApplications />
      {notice && <Alert tone="success" title={notice} onDismiss={dismissNotice} />}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium text-slate-700">{job.company}</p>
          <h1 className="text-2xl font-bold tracking-tight break-words text-slate-900">
            {job.jobTitle}
          </h1>
          <StatusBadge status={job.status} />
        </div>
        <div className="flex gap-3">
          <Link
            to={`/applications/${job.id}/edit`}
            aria-label={`Edit ${job.company}, ${job.jobTitle}`}
            className={buttonClasses({ variant: "secondary" })}
          >
            Edit
          </Link>
          <DeleteApplication job={job} />
        </div>
      </div>
      {query.isError && (
        <ErrorAlert
          title="Could not refresh this application"
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      )}
      <ApplicationDetails job={job} />
    </div>
  );
}
