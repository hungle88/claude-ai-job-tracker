import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { ErrorAlert } from "../../components/ErrorAlert";
import { applyServerFieldErrors } from "../../components/form/serverErrors";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { Textarea } from "../../components/ui/Textarea";
import type { AnalyzeJobInput } from "./api";
import { ANALYSIS_FORM_FIELDS, analysisFormSchema, MAX_DOCUMENT_CHARS } from "./analysisSchema";
import type { AnalysisFormValues } from "./analysisSchema";
import { describeKinds, findSensitive } from "./sensitive";

interface AnalysisFormProps {
  /** Must reject with the API error when the analysis fails. */
  onSubmit: (input: AnalyzeJobInput) => Promise<unknown>;
}

interface Finding {
  document: string;
  description: string;
}

/** What looks sensitive in each document, or [] if nothing does. */
function sensitiveFindings(input: AnalyzeJobInput): Finding[] {
  const documents = [
    { document: "Your resume", kinds: findSensitive(input.resumeText) },
    { document: "The job description", kinds: findSensitive(input.jobDescription) },
  ];
  return documents
    .filter(({ kinds }) => kinds.length > 0)
    .map(({ document, kinds }) => ({ document, description: describeKinds(kinds) }));
}

const characters = (text: string) =>
  `${text.length.toLocaleString("en-US")} of ${MAX_DOCUMENT_CHARS.toLocaleString("en-US")} characters`;

/**
 * The resume and job description to analyze. Says plainly that the text goes to an external AI
 * provider, asks before sending text that looks like personal data, and never sends twice at once.
 */
export function AnalysisForm({ onSubmit }: AnalysisFormProps) {
  const [formError, setFormError] = useState<unknown>(null);
  const [toConfirm, setToConfirm] = useState<{ input: AnalyzeJobInput; findings: Finding[] }>();
  // Set synchronously, so a second submit before React re-renders is still ignored.
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<AnalysisFormValues, unknown, AnalyzeJobInput>({
    resolver: zodResolver(analysisFormSchema),
    defaultValues: { resumeText: "", jobDescription: "" },
  });
  const [resumeText, jobDescription] = useWatch({
    control,
    name: ["resumeText", "jobDescription"],
  });

  const send = async (input: AnalyzeJobInput) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setFormError(null);
    try {
      await onSubmit(input);
    } catch (error) {
      if (!applyServerFieldErrors(error, setError, ANALYSIS_FORM_FIELDS)) setFormError(error);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  const review = (input: AnalyzeJobInput) => {
    if (submitting.current) return;
    const findings = sensitiveFindings(input);
    if (findings.length > 0) {
      setToConfirm({ input, findings });
      return;
    }
    void send(input);
  };

  return (
    <form noValidate onSubmit={(event) => void handleSubmit(review)(event)} className="space-y-6">
      {formError !== null && <ErrorAlert title="The analysis failed" error={formError} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <Textarea
          label="Your resume"
          hint={`Paste the text of your resume. ${characters(resumeText)}.`}
          required
          rows={14}
          readOnly={pending}
          error={errors.resumeText?.message}
          {...register("resumeText")}
        />
        <Textarea
          label="Job description"
          hint={`Paste the full job posting. ${characters(jobDescription)}.`}
          required
          rows={14}
          readOnly={pending}
          error={errors.jobDescription?.message}
          {...register("jobDescription")}
        />
      </div>

      <Alert tone="info" title="Your text is sent to an external AI provider">
        When you select Analyze, your resume and the job description are sent to Anthropic, the
        provider of the Claude AI model, to produce the analysis. CareerTrack doesn’t store the text
        or the results. Remove anything you don’t want to share, such as your phone number or home
        address.
      </Alert>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" loading={pending}>
          {pending ? "Analyzing…" : "Analyze"}
        </Button>
        {pending && (
          <p role="status" className="text-sm text-slate-700">
            Analyzing your resume. This can take up to two minutes.
          </p>
        )}
      </div>

      <ConfirmDialog
        open={toConfirm !== undefined}
        title="Send personal information?"
        description={
          <>
            <p>This text appears to include personal information:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {toConfirm?.findings.map(({ document, description }) => (
                <li key={document}>
                  {document} contains {description}.
                </li>
              ))}
            </ul>
            <p className="mt-2">
              It will be sent to Anthropic with the rest of the text. The analysis doesn’t need it:
              you can cancel and remove it first.
            </p>
          </>
        }
        cancelLabel="Cancel and edit"
        confirmLabel="Send anyway"
        tone="primary"
        onCancel={() => {
          setToConfirm(undefined);
        }}
        onConfirm={() => {
          const input = toConfirm?.input;
          setToConfirm(undefined);
          if (input) void send(input);
        }}
      />
    </form>
  );
}
