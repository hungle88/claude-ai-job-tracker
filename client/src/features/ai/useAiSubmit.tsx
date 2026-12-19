import { useRef, useState } from "react";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { describeKinds, findSensitive } from "./sensitive";

/** A piece of user text that goes to the AI, named as the confirmation should name it. */
export interface AiDocument {
  /** "Your resume", "The job description". */
  name: string;
  text: string;
}

interface Finding {
  name: string;
  description: string;
}

interface UseAiSubmitOptions<T> {
  /** Must reject with the API error when the request fails. */
  onSubmit: (input: T) => Promise<unknown>;
  /** The texts to check for personal information before sending. */
  documents: (input: T) => AiDocument[];
  /** Shows a server error on form fields; returns true if it did (no form-level alert then). */
  showFieldErrors: (error: unknown) => boolean;
}

/**
 * Sends a form's input to an AI endpoint: asks first if the text looks like it contains personal
 * information, never sends twice at once, and keeps the pending and error state. Render `dialog`.
 */
export function useAiSubmit<T>({ onSubmit, documents, showFieldErrors }: UseAiSubmitOptions<T>) {
  const [formError, setFormError] = useState<unknown>(null);
  const [toConfirm, setToConfirm] = useState<{ input: T; findings: Finding[] }>();
  // Set synchronously, so a second submit before React re-renders is still ignored.
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);

  const send = async (input: T) => {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setFormError(null);
    try {
      await onSubmit(input);
    } catch (error) {
      if (!showFieldErrors(error)) setFormError(error);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  };

  /** For handleSubmit: checks for personal information, then sends or asks first. */
  const review = (input: T) => {
    if (submitting.current) return;
    const findings = documents(input)
      .map(({ name, text }) => ({ name, kinds: findSensitive(text) }))
      .filter(({ kinds }) => kinds.length > 0)
      .map(({ name, kinds }) => ({ name, description: describeKinds(kinds) }));
    if (findings.length > 0) {
      setToConfirm({ input, findings });
      return;
    }
    void send(input);
  };

  const dialog = (
    <ConfirmDialog
      open={toConfirm !== undefined}
      title="Send personal information?"
      description={
        <>
          <p>This text appears to include personal information:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {toConfirm?.findings.map(({ name, description }) => (
              <li key={name}>
                {name} contains {description}.
              </li>
            ))}
          </ul>
          <p className="mt-2">
            It will be sent to Anthropic with the rest of the text. The AI doesn’t need it: you can
            cancel and remove it first.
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
        if (input !== undefined) void send(input);
      }}
    />
  );

  return { pending, formError, review, dialog };
}
