import type { ReactNode } from "react";
import { Card } from "../../components/ui/Card";
import { cx, FOCUS_RING } from "../../components/ui/cx";
import type { Job } from "./api";
import {
  formatCalendarDate,
  formatSalary,
  formatTimestamp,
  STATUS_LABELS,
  WORK_ARRANGEMENT_LABELS,
} from "./format";

const LINK = cx(
  "rounded-sm font-medium break-all text-indigo-700 underline underline-offset-2",
  FOCUS_RING,
);

function NotSet({ label = "Not set" }: { label?: string }) {
  return <span className="text-slate-600">{label}</span>;
}

function Item({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-sm font-medium text-slate-600">{term}</dt>
      <dd className="text-sm text-slate-900">{children}</dd>
    </div>
  );
}

/** Only http(s) links are rendered as links; anything else is shown as text. */
function postingLink(url: string): ReactNode {
  if (!/^https?:\/\//i.test(url)) return url;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={LINK}>
      {url}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function LongText({ text, empty }: { text: string | null; empty: string }) {
  if (text === null) return <p className="text-sm text-slate-600">{empty}</p>;
  return <p className="text-sm break-words whitespace-pre-wrap text-slate-900">{text}</p>;
}

/** Everything recorded about one application, read-only. */
export function ApplicationDetails({ job }: { job: Job }) {
  const salary = formatSalary(job);
  return (
    <div className="space-y-6">
      <Card title="Overview">
        <dl className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Item term="Status">{STATUS_LABELS[job.status]}</Item>
          <Item term="Location">{job.location ?? <NotSet />}</Item>
          <Item term="Work arrangement">
            {job.workArrangement ? WORK_ARRANGEMENT_LABELS[job.workArrangement] : <NotSet />}
          </Item>
          <Item term="Salary">{salary ?? <NotSet />}</Item>
          <Item term="Application date">
            {job.appliedDate ? (
              <time dateTime={job.appliedDate}>{formatCalendarDate(job.appliedDate)}</time>
            ) : (
              <NotSet label="Not applied yet" />
            )}
          </Item>
          <Item term="Job posting">{job.jobUrl ? postingLink(job.jobUrl) : <NotSet />}</Item>
        </dl>
      </Card>

      <Card title="Recruiter">
        <dl className="grid gap-5 sm:grid-cols-2">
          <Item term="Name">{job.recruiterName ?? <NotSet />}</Item>
          <Item term="Email">
            {job.recruiterEmail ? (
              <a href={`mailto:${job.recruiterEmail}`} className={LINK}>
                {job.recruiterEmail}
              </a>
            ) : (
              <NotSet />
            )}
          </Item>
        </dl>
      </Card>

      <Card title="Job description">
        <LongText text={job.jobDescription} empty="No description saved." />
      </Card>

      <Card title="Notes">
        <LongText text={job.notes} empty="No notes yet." />
      </Card>

      <p className="text-sm text-slate-600">
        Added <time dateTime={job.createdAt}>{formatTimestamp(job.createdAt)}</time> · Last updated{" "}
        <time dateTime={job.updatedAt}>{formatTimestamp(job.updatedAt)}</time>
      </p>
    </div>
  );
}
