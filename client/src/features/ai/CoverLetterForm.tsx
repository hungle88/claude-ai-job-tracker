import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { ErrorAlert } from "../../components/ErrorAlert";
import { applyServerFieldErrors } from "../../components/form/serverErrors";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { AiPrivacyNotice } from "./AiPrivacyNotice";
import type { CoverLetterInput } from "./api";
import { MAX_DOCUMENT_CHARS } from "./analysisSchema";
import { COVER_LETTER_FORM_FIELDS, coverLetterFormSchema } from "./coverLetterSchema";
import type { CoverLetterFormValues } from "./coverLetterSchema";
import { useAiSubmit } from "./useAiSubmit";

interface CoverLetterFormProps {
  /** Must reject with the API error when generation fails. */
  onSubmit: (input: CoverLetterInput) => Promise<unknown>;
  /** The letter on the page has edits that a new letter would replace. */
  hasEdits: boolean;
}

const characters = (text: string) =>
  `${text.length.toLocaleString("en-US")} of ${MAX_DOCUMENT_CHARS.toLocaleString("en-US")} characters`;

/**
 * The details for a cover letter. Says plainly that they go to an external AI provider, asks
 * before sending personal information or replacing an edited letter, and never sends twice.
 */
export function CoverLetterForm({ onSubmit, hasEdits }: CoverLetterFormProps) {
  const [toReplace, setToReplace] = useState<CoverLetterInput>();
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<CoverLetterFormValues, unknown, CoverLetterInput>({
    resolver: zodResolver(coverLetterFormSchema),
    defaultValues: { companyName: "", jobTitle: "", resumeText: "", jobDescription: "" },
  });
  const [resumeText, jobDescription] = useWatch({
    control,
    name: ["resumeText", "jobDescription"],
  });
  const { pending, formError, review, dialog } = useAiSubmit({
    onSubmit,
    documents: (input: CoverLetterInput) => [
      { name: "Your resume or experience", text: input.resumeText },
      { name: "The job description", text: input.jobDescription },
    ],
    showFieldErrors: (error) => applyServerFieldErrors(error, setError, COVER_LETTER_FORM_FIELDS),
  });

  const start = (input: CoverLetterInput) => {
    if (pending) return;
    if (hasEdits) {
      setToReplace(input);
      return;
    }
    review(input);
  };

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(start)(event)} className="space-y-6">
      {formError !== null && (
        <ErrorAlert title="The letter couldn’t be written" error={formError} />
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <Input
          label="Company name"
          required
          autoComplete="organization"
          readOnly={pending}
          error={errors.companyName?.message}
          {...register("companyName")}
        />
        <Input
          label="Job title"
          required
          autoComplete="off"
          readOnly={pending}
          error={errors.jobTitle?.message}
          {...register("jobTitle")}
        />
        <Textarea
          label="Your resume or experience"
          hint={`Paste your resume, or describe your experience. The letter uses only what you write here. ${characters(resumeText)}.`}
          required
          rows={12}
          readOnly={pending}
          error={errors.resumeText?.message}
          {...register("resumeText")}
        />
        <Textarea
          label="Job description"
          hint={`Paste the full job posting. ${characters(jobDescription)}.`}
          required
          rows={12}
          readOnly={pending}
          error={errors.jobDescription?.message}
          {...register("jobDescription")}
        />
      </div>

      <AiPrivacyNotice
        action="Generate"
        sent="the company name, job title, your resume or experience, and the job description"
        purpose="the letter"
      />

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" loading={pending}>
          {pending ? "Generating…" : "Generate"}
        </Button>
        {pending && (
          <p role="status" className="text-sm text-slate-700">
            Writing your cover letter. This can take up to two minutes.
          </p>
        )}
      </div>

      <ConfirmDialog
        open={toReplace !== undefined}
        title="Replace your edited letter?"
        description="A new letter replaces the one below, including your edits. Copy it first if you want to keep it."
        cancelLabel="Keep my letter"
        confirmLabel="Replace it"
        tone="primary"
        onCancel={() => {
          setToReplace(undefined);
        }}
        onConfirm={() => {
          const input = toReplace;
          setToReplace(undefined);
          if (input) review(input);
        }}
      />
      {dialog}
    </form>
  );
}
