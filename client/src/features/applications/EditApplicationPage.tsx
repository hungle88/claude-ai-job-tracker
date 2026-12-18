import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { ApiError } from "../../api/http";
import { ErrorAlert } from "../../components/ErrorAlert";
import { usePageTitle } from "../../lib/usePageTitle";
import { NotFoundContent } from "../../pages/NotFoundPage";
import { jobQuery } from "./api";
import type { Job } from "./api";
import { ApplicationNotFound } from "./ApplicationNotFound";
import { ApplicationSkeleton, BackToApplications } from "./ApplicationDetailPage";
import { JobApplicationForm } from "./JobApplicationForm";
import { useJobIdParam } from "./jobId";
import { useUpdateJob } from "./mutations";
import { withNotice } from "./notice";

export function EditApplicationPage() {
  const id = useJobIdParam();
  if (id === null) return <NotFoundContent />;
  return <EditApplication id={id} />;
}

function EditApplication({ id }: { id: string }) {
  usePageTitle("Edit application");
  const query = useQuery(jobQuery(id));

  if (query.error instanceof ApiError && query.error.status === 404) {
    return <ApplicationNotFound />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <BackToApplications />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Edit application</h1>
        {query.data && (
          <p className="mt-1 text-sm text-slate-700">
            {query.data.company} – {query.data.jobTitle}
          </p>
        )}
      </div>
      {query.data ? (
        <EditForm job={query.data} />
      ) : query.isError ? (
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

function EditForm({ job }: { job: Job }) {
  const navigate = useNavigate();
  const update = useUpdateJob(job.id);
  return (
    <JobApplicationForm
      mode="edit"
      job={job}
      submitLabel="Save changes"
      pendingLabel="Saving…"
      errorTitle="Could not save your changes"
      cancelTo={`/applications/${job.id}`}
      onSubmit={async (changes) => {
        await update.mutateAsync(changes);
        await navigate(`/applications/${job.id}`, withNotice("Changes saved."));
      }}
    />
  );
}
