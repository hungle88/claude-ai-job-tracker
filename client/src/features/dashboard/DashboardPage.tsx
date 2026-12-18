import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { buttonClasses } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { usePageTitle } from "../../lib/usePageTitle";
import { browserTimeZone, dashboardQuery } from "./api";
import { RecentApplications } from "./RecentApplications";
import { StatCards } from "./StatCards";
import { StatusChart } from "./StatusChart";

function DashboardSkeleton() {
  return (
    <div>
      <p role="status" className="sr-only">
        Loading your dashboard
      </p>
      <div aria-hidden="true" className="space-y-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
              <Skeleton className="h-8 w-12" />
              <Skeleton className="w-28" />
            </div>
          ))}
        </div>
        <div className="h-64 rounded-lg border border-slate-200 bg-white p-5">
          <Skeleton className="w-40" />
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  usePageTitle("Dashboard");
  const query = useQuery(dashboardQuery(browserTimeZone()));
  const { data } = query;

  let content;
  if (query.isPending) {
    content = <DashboardSkeleton />;
  } else if (!data) {
    content = (
      <ErrorAlert
        title="Could not load your dashboard"
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    );
  } else if (data.stats.total === 0) {
    content = (
      <EmptyState
        title="No applications yet"
        description="Add the jobs you have applied for, or plan to, and your statistics appear here."
        action={
          <Link to="/applications/new" className={buttonClasses()}>
            Add application
          </Link>
        }
      />
    );
  } else {
    content = (
      <div className="space-y-6">
        {query.isError && (
          <ErrorAlert
            title="Could not refresh your dashboard"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        )}
        <section aria-labelledby="dashboard-summary">
          <h2 id="dashboard-summary" className="sr-only">
            Summary
          </h2>
          <StatCards stats={data.stats} />
        </section>
        <div className="grid gap-6 lg:grid-cols-2">
          <StatusChart stats={data.stats} />
          <RecentApplications recent={data.recent} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-700">Your job search at a glance.</p>
      </div>
      {content}
    </div>
  );
}
