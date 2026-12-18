import { Link } from "react-router";
import { Card } from "../../components/ui/Card";
import { cx, FOCUS_RING } from "../../components/ui/cx";
import { formatCalendarDate } from "../applications/format";
import { StatusBadge } from "../applications/StatusBadge";
import type { RecentApplication } from "./api";

const LINK = cx("rounded-sm font-medium text-indigo-700 hover:underline", FOCUS_RING);

export function RecentApplications({ recent }: { recent: RecentApplication[] }) {
  return (
    <Card
      title="Recent applications"
      description="The latest you added."
      actions={
        <Link to="/applications" className={cx(LINK, "text-sm")}>
          View all applications
        </Link>
      }
    >
      <ul className="divide-y divide-slate-200">
        {recent.map((job) => (
          <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="min-w-0">
              <Link
                to={`/applications/${job.id}`}
                aria-label={`${job.company}, ${job.jobTitle}`}
                className={LINK}
              >
                {job.company}
              </Link>
              <p className="truncate text-sm text-slate-700">{job.jobTitle}</p>
            </div>
            <div className="flex items-center gap-3 text-sm text-slate-600">
              {job.appliedDate ? (
                <span>
                  Applied{" "}
                  <time dateTime={job.appliedDate}>{formatCalendarDate(job.appliedDate)}</time>
                </span>
              ) : (
                <span>Not applied yet</span>
              )}
              <StatusBadge status={job.status} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
