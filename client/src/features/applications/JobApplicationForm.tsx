import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { applyServerFieldErrors } from "../../components/form/serverErrors";
import { Alert } from "../../components/ui/Alert";
import { Button, buttonClasses } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Textarea } from "../../components/ui/Textarea";
import { APPLICATION_STATUSES, WORK_ARRANGEMENTS } from "./api";
import type { Job, JobChanges, JobInput } from "./api";
import { STATUS_LABELS, WORK_ARRANGEMENT_LABELS } from "./format";
import { changedFields, JOB_FORM_FIELDS, jobFormSchema, jobToInput, toFormValues } from "./jobForm";
import type { JobFormValues } from "./jobForm";

const STATUS_OPTIONS = APPLICATION_STATUSES.map((value) => ({
  value,
  label: STATUS_LABELS[value],
}));
const ARRANGEMENT_OPTIONS = WORK_ARRANGEMENTS.map((value) => ({
  value,
  label: WORK_ARRANGEMENT_LABELS[value],
}));

type JobApplicationFormProps = {
  submitLabel: string;
  pendingLabel: string;
  /** Title of the alert shown when saving fails for a reason not tied to one field. */
  errorTitle: string;
  cancelTo: string;
} & (
  | { mode: "create"; onSubmit: (input: JobInput) => Promise<unknown> }
  | {
      mode: "edit";
      job: Job;
      /** Receives only the changed fields. */
      onSubmit: (changes: JobChanges) => Promise<unknown>;
    }
);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="space-y-4 border-t border-slate-200 pt-6 first:border-t-0 first:pt-0">
      <legend className="float-left mb-4 w-full text-base font-semibold text-slate-900">
        {title}
      </legend>
      <div className="clear-left grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/**
 * Creates or edits an application. Validates like the server does, shows the server's field
 * errors on their fields and anything else above the form, and never sends twice at once.
 * `onSubmit` must reject with the API error when saving fails.
 */
export function JobApplicationForm(props: JobApplicationFormProps) {
  const { submitLabel, pendingLabel, errorTitle, cancelTo } = props;
  const [formError, setFormError] = useState<unknown>(null);
  const [noChanges, setNoChanges] = useState(false);
  // Set synchronously, so a second submit before React re-renders is still ignored.
  const submitting = useRef(false);
  // Not formState.isSubmitting: an ignored second submit would clear that flag while the first
  // request is still running.
  const [pending, setPending] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<JobFormValues, unknown, JobInput>({
    resolver: zodResolver(jobFormSchema),
    defaultValues: toFormValues(props.mode === "edit" ? props.job : undefined),
  });

  const submit = async (input: JobInput) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setFormError(null);
    setNoChanges(false);
    try {
      if (props.mode === "edit") {
        const changes = changedFields(jobToInput(props.job), input);
        if (Object.keys(changes).length === 0) {
          setNoChanges(true);
          return;
        }
        await props.onSubmit(changes);
      } else {
        await props.onSubmit(input);
      }
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, JOB_FORM_FIELDS)) setFormError(error);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  const text = (name: (typeof JOB_FORM_FIELDS)[number]) => ({
    error: errors[name]?.message,
    ...register(name),
  });

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(submit)(event)} className="space-y-6">
      {formError !== null && <ErrorAlert title={errorTitle} error={formError} />}
      {noChanges && (
        <Alert tone="info" title="No changes to save">
          Change a field, or cancel to go back.
        </Alert>
      )}

      <div className="space-y-6 rounded-lg border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <Section title="Role">
          <Input label="Company" required autoComplete="organization" {...text("company")} />
          <Input label="Job title" required autoComplete="off" {...text("jobTitle")} />
          <Input label="Location" hint="City, region or country" {...text("location")} />
          <Select
            label="Work arrangement"
            placeholder="Not set"
            options={ARRANGEMENT_OPTIONS}
            {...text("workArrangement")}
          />
          <Input
            label="Job posting URL"
            type="url"
            inputMode="url"
            placeholder="https://"
            className="sm:col-span-2"
            {...text("jobUrl")}
          />
        </Section>

        <Section title="Progress">
          <Select label="Status" options={STATUS_OPTIONS} {...text("status")} />
          <Input label="Application date" type="date" {...text("appliedDate")} />
        </Section>

        <Section title="Salary">
          <Input
            label="Minimum"
            inputMode="numeric"
            hint="Yearly, e.g. 85000"
            {...text("salaryMin")}
          />
          <Input
            label="Maximum"
            inputMode="numeric"
            hint="Yearly, e.g. 95000"
            {...text("salaryMax")}
          />
          <Input
            label="Currency"
            hint="3-letter code, e.g. USD"
            maxLength={3}
            autoCapitalize="characters"
            autoComplete="off"
            inputClassName="uppercase"
            {...text("salaryCurrency")}
          />
        </Section>

        <Section title="Recruiter">
          <Input label="Recruiter name" autoComplete="off" {...text("recruiterName")} />
          <Input
            label="Recruiter email"
            type="email"
            autoComplete="off"
            {...text("recruiterEmail")}
          />
        </Section>

        <Section title="Details">
          <Textarea
            label="Job description"
            hint="Paste the posting, up to 20,000 characters."
            rows={8}
            className="sm:col-span-2"
            {...text("jobDescription")}
          />
          <Textarea
            label="Notes"
            hint="Anything to remember: contacts, interview prep, follow-ups."
            rows={5}
            className="sm:col-span-2"
            {...text("notes")}
          />
        </Section>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Link to={cancelTo} className={buttonClasses({ variant: "secondary" })}>
          Cancel
        </Link>
        <Button type="submit" loading={pending} loadingText={pendingLabel}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
