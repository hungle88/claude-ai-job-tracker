import { useEffect, useRef, useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Textarea } from "../../components/ui/Textarea";

interface GeneratedLetterProps {
  /** The letter as edited; starts as the generated text. */
  text: string;
  onChange: (text: string) => void;
  /** Statements the AI couldn't back with a quote from the resume. */
  unverifiedClaims: string[];
}

type CopyState = "idle" | "copied" | "failed";

/**
 * The generated letter: editable, copyable, with claims to check before sending. Render it with a
 * new key for each new letter: it takes focus when it mounts.
 */
export function GeneratedLetter({ text, onChange, unverifiedClaims }: GeneratedLetterProps) {
  const [copy, setCopy] = useState<CopyState>("idle");
  const letterRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    letterRef.current?.focus();
  }, []);

  const copyLetter = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopy("copied");
    } catch {
      // No clipboard access (an insecure origin, or the browser refused).
      setCopy("failed");
    }
  };

  return (
    <section aria-labelledby="generated-letter" className="space-y-4">
      <div>
        <h2 id="generated-letter" className="text-xl font-semibold text-slate-900">
          Your cover letter
        </h2>
        <p className="mt-1 text-sm text-slate-700">
          Written by AI from what you entered. Read it carefully and edit it before you send it.
        </p>
      </div>

      {unverifiedClaims.length > 0 && (
        <Alert tone="warning" title="Check these statements before you send the letter">
          <p>They couldn’t be matched to your resume or experience. Correct or remove them:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {unverifiedClaims.map((claim) => (
              <li key={claim}>{claim}</li>
            ))}
          </ul>
        </Alert>
      )}

      <Textarea
        ref={letterRef}
        label="Cover letter"
        hint="You can edit the letter here before you copy it."
        rows={20}
        value={text}
        onChange={(event) => {
          onChange(event.target.value);
          setCopy("idle");
        }}
      />

      <div className="flex flex-wrap items-center gap-4">
        <Button variant="secondary" onClick={() => void copyLetter()}>
          Copy letter
        </Button>
        <p role="status" className="text-sm text-slate-700">
          {copy === "copied" && "Copied to clipboard."}
          {copy === "failed" && "Couldn’t copy. Select the letter and copy it yourself."}
        </p>
      </div>
    </section>
  );
}
