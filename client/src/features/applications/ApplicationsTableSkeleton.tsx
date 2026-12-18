import { Skeleton } from "../../components/ui/Skeleton";
import { cx } from "../../components/ui/cx";
import { APPLICATION_COLUMNS, TABLE_CLASSES } from "./ApplicationsTable";

const ROWS = 5;
const WIDTHS = ["w-28", "w-36", "w-24", "w-16", "w-20", "w-24", "w-32", "w-16"] as const;

/** The table's shape while the first page loads. Screen readers hear one status message. */
export function ApplicationsTableSkeleton() {
  return (
    <div>
      <p role="status" className="sr-only">
        Loading applications
      </p>
      <div aria-hidden="true" className={TABLE_CLASSES.region}>
        <table className={TABLE_CLASSES.table}>
          <thead className={TABLE_CLASSES.head}>
            <tr>
              {APPLICATION_COLUMNS.map((column) => (
                <th key={column} className={TABLE_CLASSES.headCell}>
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {Array.from({ length: ROWS }, (_, row) => (
              <tr key={row}>
                {WIDTHS.map((width, column) => (
                  <td key={column} className={TABLE_CLASSES.cell}>
                    <Skeleton className={cx(width, column === 4 && "h-5 rounded-full")} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
