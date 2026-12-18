import { useNavigate } from "react-router";
import { usePageTitle } from "../../lib/usePageTitle";
import { BackToApplications } from "./ApplicationDetailPage";
import { JobApplicationForm } from "./JobApplicationForm";
import { useCreateJob } from "./mutations";
import { withNotice } from "./notice";

export function NewApplicationPage() {
  usePageTitle("New application");
  const navigate = useNavigate();
  const create = useCreateJob();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <BackToApplications />
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">New application</h1>
        <p className="mt-1 text-sm text-slate-700">
          Fields marked <span aria-hidden="true">*</span>
          <span className="sr-only">as required</span> are required.
        </p>
      </div>
      <JobApplicationForm
        mode="create"
        submitLabel="Add application"
        pendingLabel="Adding…"
        errorTitle="Could not add the application"
        cancelTo="/applications"
        onSubmit={async (input) => {
          const job = await create.mutateAsync(input);
          await navigate(`/applications/${job.id}`, withNotice("Application added."));
        }}
      />
    </div>
  );
}
