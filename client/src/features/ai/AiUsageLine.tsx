import { formatTimestamp } from "../applications/format";
import type { AiStatus } from "./api";

/** The daily AI limit, which resume analyses and cover letters share. */
export function AiUsageLine({ status }: { status: AiStatus }) {
  return (
    <p className="text-sm text-slate-700">
      {`${String(status.remaining)} of ${String(status.limit)} AI requests left in the last 24 hours, shared by resume analysis and cover letters.`}
      {status.remaining === 0 && status.resetsAt && (
        <> You can make another after {formatTimestamp(status.resetsAt)}.</>
      )}
    </p>
  );
}
