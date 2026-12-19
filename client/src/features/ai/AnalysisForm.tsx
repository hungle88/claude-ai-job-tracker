import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { ErrorAlert } from "../../components/ErrorAlert";
import { applyServerFieldErrors } from "../../components/form/serverErrors";
import { Button } from "../../components/ui/Button";
import { Textarea } from "../../components/ui/Textarea";
import { AiPrivacyNotice } from "./AiPrivacyNotice";
import type { AnalyzeJobInput } from "./api";
import { ANALYSIS_FORM_FIELDS, analysisFormSchema, MAX_DOCUMENT_CHARS } from "./analysisSchema";
import type { AnalysisFormValues } from "./analysisSchema";
import { useAiSubmit } from "./useAiSubmit";

interface AnalysisFormProps {
  /** Must reject with the API error when the analysis fails. */
  onSubmit: (input: AnalyzeJobInput) => Promise<unknown>;
}

const characters = (text: string) =>
  `${text.length.toLocaleString("en-US")} of ${MAX_DOCUMENT_CHARS.toLocaleString("en-US")} characters`;

/**
 * The resume and job description to analyze. Says plainly that the text goes to an external AI
 * provider, asks before sending text that looks like personal data, and never sends twice at once.
 */
export function AnalysisForm({ onSubmit }: AnalysisFormProps) {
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

  const { pending, formError, review, dialog } = useAiSubmit({
    onSubmit,
    documents: (input: AnalyzeJobInput) => [
      { name: "Your resume", text: input.resumeText },
      { name: "The job description", text: input.jobDescription },
    ],
    showFieldErrors: (error) => applyServerFieldErrors(error, setError, ANALYSIS_FORM_FIELDS),
  });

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

      <AiPrivacyNotice
        action="Analyze"
        sent="your resume and the job description"
        purpose="the analysis"
      />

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

      {dialog}
    </form>
  );
}
