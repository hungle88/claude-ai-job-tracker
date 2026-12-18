import { Link } from "react-router";
import { buttonClasses } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { usePageTitle } from "../../lib/usePageTitle";

/** The API said 404: deleted, or never this user's. */
export function ApplicationNotFound() {
  usePageTitle("Application not found");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Application not found</h1>
      <EmptyState
        title="This application doesn’t exist"
        description="It may have been deleted, or the link is wrong."
        action={
          <Link to="/applications" className={buttonClasses({ variant: "secondary" })}>
            Back to applications
          </Link>
        }
      />
    </div>
  );
}
