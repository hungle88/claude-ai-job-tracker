import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import type { Job } from "./api";
import { useDeleteJob } from "./mutations";
import { withNotice } from "./notice";

/** A Delete button that asks first, then deletes and returns to the list. */
export function DeleteApplication({ job }: { job: Job }) {
  const navigate = useNavigate();
  const deletion = useDeleteJob(job.id);
  const [open, setOpen] = useState(false);
  // Set synchronously, so a double click deletes (and navigates) once.
  const deleting = useRef(false);

  const confirm = () => {
    if (deleting.current) return;
    deleting.current = true;
    deletion.mutate(undefined, {
      onSuccess: () => {
        void navigate("/applications", withNotice("Application deleted."));
      },
      onSettled: () => {
        deleting.current = false;
      },
    });
  };

  const cancel = () => {
    setOpen(false);
    deletion.reset();
  };

  return (
    <>
      <Button
        variant="danger"
        onClick={() => {
          setOpen(true);
        }}
      >
        Delete
      </Button>
      <ConfirmDialog
        open={open}
        title="Delete this application?"
        description={`${job.company} – ${job.jobTitle} will be permanently deleted, with its notes and recruiter details. This can’t be undone.`}
        confirmLabel="Delete application"
        pendingLabel="Deleting…"
        pending={deletion.isPending}
        onConfirm={confirm}
        onCancel={cancel}
      >
        {deletion.isError && (
          <ErrorAlert title="Could not delete the application" error={deletion.error} />
        )}
      </ConfirmDialog>
    </>
  );
}
