import { Alert } from "../../components/ui/Alert";

interface AiPrivacyNoticeProps {
  /** The button that sends, such as "Analyze". */
  action: string;
  /** What is sent, such as "your resume and the job description". */
  sent: string;
  /** What the AI produces, such as "the analysis". */
  purpose: string;
}

/** Shown beside every AI form, before anything is sent. */
export function AiPrivacyNotice({ action, sent, purpose }: AiPrivacyNoticeProps) {
  return (
    <Alert tone="info" title="Your text is sent to an external AI provider">
      When you select {action}, {sent} are sent to Anthropic, the provider of the Claude AI model,
      to produce {purpose}. Claude AI Job Tracker doesn’t store the text or the results. Remove
      anything you don’t want to share, such as your phone number or home address.
    </Alert>
  );
}
