import { Card } from "../../components/ui/Card";
import type { BadgeTone } from "../../components/ui/Badge";
import { APPLICATION_STATUSES } from "../applications/enums";
import { STATUS_LABELS, STATUS_TONES } from "../applications/format";
import type { Dashboard } from "./api";

const BAR_COLORS: Record<BadgeTone, string> = {
  neutral: "bg-slate-500",
  info: "bg-blue-600",
  success: "bg-green-600",
  warning: "bg-amber-500",
  danger: "bg-red-600",
};

/** Whole-number percentage of the total; 0 when there is nothing to divide. */
export function share(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 100);
}

/**
 * A bar chart that is a table: the numbers are the text alternative, read in order by screen
 * readers, and the bars are decoration. Every bar has its label and count beside it.
 */
export function StatusChart({ stats }: { stats: Dashboard["stats"] }) {
  return (
    <Card title="Status distribution" description="Where your applications stand now.">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Applications by status</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Status</th>
            <th scope="col">Applications</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          {APPLICATION_STATUSES.map((status) => {
            const count = stats.byStatus[status];
            const percent = share(count, stats.total);
            return (
              <tr key={status}>
                <th scope="row" className="w-28 py-1.5 pr-3 font-medium text-slate-900">
                  {STATUS_LABELS[status]}
                </th>
                <td className="w-12 py-1.5 pr-3 text-right text-slate-900 tabular-nums">{count}</td>
                <td className="py-1.5">
                  <div className="flex items-center gap-3">
                    <div aria-hidden="true" className="h-3 flex-1 rounded-full bg-slate-100">
                      <div
                        className={`h-3 rounded-full ${BAR_COLORS[STATUS_TONES[status]]}`}
                        style={{ width: count > 0 ? `max(${String(percent)}%, 0.5rem)` : "0" }}
                      />
                    </div>
                    <span className="w-10 text-right text-slate-700 tabular-nums">{percent}%</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
