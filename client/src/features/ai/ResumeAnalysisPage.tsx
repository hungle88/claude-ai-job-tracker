import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorAlert } from "../../components/ErrorAlert";
import { LoadingStatus } from "../../components/LoadingStatus";
import { Alert } from "../../components/ui/Alert";
import { usePageTitle } from "../../lib/usePageTitle";
import { formatTimestamp } from "../applications/format";
import { AnalysisForm } from "./AnalysisForm";
import { AnalysisResults } from "./AnalysisResults";
import { aiStatusQuery, useAnalyzeJob } from "./api";
import type { AiStatus, AnalyzeJobInput, JobAnalysis } from "./api";

function UsageLine({ status }: { status: AiStatus }) {
  const left = `${String(status.remaining)} of ${String(status.limit)} analyses left in the last 24 hours.`;
  return (
    <p className="text-sm text-slate-700">
      {left}
      {status.remaining === 0 && status.resetsAt && (
        <> You can run another after {formatTimestamp(status.resetsAt)}.</>
      )}
    </p>
  );
}

export function ResumeAnalysisPage() {
  usePageTitle("Resume analysis");
  const status = useQuery(aiStatusQuery);
  const analyze = useAnalyzeJob();
  const [analysis, setAnalysis] = useState<JobAnalysis>();

  const submit = async (input: AnalyzeJobInput) => {
    setAnalysis(undefined);
    try {
      setAnalysis(await analyze.mutateAsync(input));
    } finally {
      analyze.reset(); // drops the finished request, and the resume text in it, from the cache
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Resume analysis</h1>
        <p className="mt-1 text-slate-700">
          Compare your resume with a job description: what matches, what’s missing, and what to
          improve.
        </p>
      </div>

      {status.isPending ? (
        <LoadingStatus label="Checking AI availability…" />
      ) : status.isError ? (
        <ErrorAlert
          title="Couldn’t check AI availability"
          error={status.error}
          onRetry={() => void status.refetch()}
        />
      ) : !status.data.available ? (
        <Alert tone="info" title="AI analysis is turned off">
          This CareerTrack server isn’t connected to an AI provider, so resume analysis isn’t
          available.
        </Alert>
      ) : (
        <>
          <UsageLine status={status.data} />
          <AnalysisForm onSubmit={submit} />
          {analysis && <AnalysisResults analysis={analysis} />}
        </>
      )}
    </div>
  );
}
