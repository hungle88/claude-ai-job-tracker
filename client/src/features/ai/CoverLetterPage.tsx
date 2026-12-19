import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorAlert } from "../../components/ErrorAlert";
import { LoadingStatus } from "../../components/LoadingStatus";
import { Alert } from "../../components/ui/Alert";
import { usePageTitle } from "../../lib/usePageTitle";
import { AiUsageLine } from "./AiUsageLine";
import { aiStatusQuery, useGenerateCoverLetter } from "./api";
import type { CoverLetterInput } from "./api";
import { CoverLetterForm } from "./CoverLetterForm";
import { GeneratedLetter } from "./GeneratedLetter";

interface Draft {
  generated: string;
  text: string;
  unverifiedClaims: string[];
  version: number;
}

export function CoverLetterPage() {
  usePageTitle("Cover letter");
  const status = useQuery(aiStatusQuery);
  const generate = useGenerateCoverLetter();
  const [draft, setDraft] = useState<Draft>();

  const submit = async (input: CoverLetterInput) => {
    try {
      const { letter, unverifiedClaims } = await generate.mutateAsync(input);
      setDraft((previous) => ({
        generated: letter,
        text: letter,
        unverifiedClaims,
        version: (previous?.version ?? 0) + 1,
      }));
    } finally {
      generate.reset(); // drops the finished request, and the resume text in it, from the cache
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Cover letter</h1>
        <p className="mt-1 text-slate-700">
          Draft a concise cover letter for a job, written only from the experience you provide.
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
        <Alert tone="info" title="AI writing is turned off">
          This Claude AI Job Tracker server isn’t connected to an AI provider, so cover letters
          can’t be generated.
        </Alert>
      ) : (
        <>
          <AiUsageLine status={status.data} />
          <CoverLetterForm
            onSubmit={submit}
            hasEdits={draft !== undefined && draft.text !== draft.generated}
          />
          {draft && (
            <GeneratedLetter
              key={draft.version}
              text={draft.text}
              unverifiedClaims={draft.unverifiedClaims}
              onChange={(text) => {
                setDraft({ ...draft, text });
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
