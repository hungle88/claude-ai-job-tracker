import { useId } from "react";
import { Link } from "react-router";
import { cx, FOCUS_RING } from "../../components/ui/cx";
import type { Job } from "./api";
import { formatCalendarDate, formatSalary, WORK_ARRANGEMENT_LABELS } from "./format";
import { StatusBadge } from "./StatusBadge";

export const APPLICATION_COLUMNS = [
  "Company",
  "Job title",
  "Location",
  "Work arrangement",
  "Status",
  "Applied",
  "Salary",
  "Actions",
] as const;

// Shared with the skeleton so both tables line up exactly.
export const TABLE_CLASSES = {
  region: cx("overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs", FOCUS_RING),
  table: "min-w-full text-left text-sm",
  head: "border-b border-slate-200 bg-slate-50",
  headCell:
    "px-4 py-3 text-xs font-semibold tracking-wide whitespace-nowrap text-slate-700 uppercase",
  // The first column stays in view while the table scrolls sideways on narrow screens.
  sticky: "sticky left-0 z-10",
  cell: "px-4 py-3 whitespace-nowrap text-slate-700",
} as const;

const LINK = cx("rounded-sm font-medium text-indigo-700 hover:underline", FOCUS_RING);

/** An empty value: a dash on screen, words for screen readers. */
function Missing({ label }: { label: string }) {
  return (
    <>
      <span aria-hidden="true" className="text-slate-500">
        —
      </span>
      <span className="sr-only">{label}</span>
    </>
  );
}

export interface SortedColumn {
  column: (typeof APPLICATION_COLUMNS)[number];
  direction: "ascending" | "descending";
}

interface ApplicationsTableProps {
  jobs: Job[];
  caption: string;
  /** Another page is loading: the rows shown are about to change. */
  busy?: boolean;
  /** The column the rows are ordered by, announced with aria-sort. */
  sorted?: SortedColumn;
}

export function ApplicationsTable({ jobs, caption, busy = false, sorted }: ApplicationsTableProps) {
  const captionId = useId();

  return (
    // Focusable so keyboard users can scroll it sideways when it doesn't fit.
    <div role="region" aria-labelledby={captionId} tabIndex={0} className={TABLE_CLASSES.region}>
      <table
        aria-busy={busy || undefined}
        className={cx(TABLE_CLASSES.table, busy && "opacity-60 transition-opacity")}
      >
        <caption id={captionId} className="sr-only">
          {caption}
        </caption>
        <thead className={TABLE_CLASSES.head}>
          <tr>
            {APPLICATION_COLUMNS.map((column, index) => (
              <th
                key={column}
                scope="col"
                aria-sort={sorted?.column === column ? sorted.direction : undefined}
                className={cx(
                  TABLE_CLASSES.headCell,
                  index === 0 && cx(TABLE_CLASSES.sticky, "bg-slate-50"),
                )}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {jobs.map((job) => {
            const name = `${job.company}, ${job.jobTitle}`;
            const salary = formatSalary(job);
            return (
              <tr key={job.id} className="group hover:bg-slate-50">
                <th
                  scope="row"
                  className={cx(
                    TABLE_CLASSES.cell,
                    TABLE_CLASSES.sticky,
                    "bg-white font-medium text-slate-900 group-hover:bg-slate-50",
                  )}
                >
                  <Link to={`/applications/${job.id}`} className={LINK}>
                    {job.company}
                  </Link>
                </th>
                <td className={cx(TABLE_CLASSES.cell, "text-slate-900")}>{job.jobTitle}</td>
                <td className={TABLE_CLASSES.cell}>
                  {job.location ?? <Missing label="Not set" />}
                </td>
                <td className={TABLE_CLASSES.cell}>
                  {job.workArrangement ? (
                    WORK_ARRANGEMENT_LABELS[job.workArrangement]
                  ) : (
                    <Missing label="Not set" />
                  )}
                </td>
                <td className={TABLE_CLASSES.cell}>
                  <StatusBadge status={job.status} />
                </td>
                <td className={TABLE_CLASSES.cell}>
                  {job.appliedDate ? (
                    <time dateTime={job.appliedDate}>{formatCalendarDate(job.appliedDate)}</time>
                  ) : (
                    <Missing label="Not applied yet" />
                  )}
                </td>
                <td className={cx(TABLE_CLASSES.cell, "tabular-nums")}>
                  {salary ?? <Missing label="Not set" />}
                </td>
                <td className={TABLE_CLASSES.cell}>
                  <div className="flex gap-3">
                    {/* Names include the application: a list of bare "Edit" links is ambiguous. */}
                    <Link
                      to={`/applications/${job.id}`}
                      aria-label={`View ${name}`}
                      className={LINK}
                    >
                      View
                    </Link>
                    <Link
                      to={`/applications/${job.id}/edit`}
                      aria-label={`Edit ${name}`}
                      className={LINK}
                    >
                      Edit
                    </Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
