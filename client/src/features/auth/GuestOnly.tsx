import { Navigate, Outlet, useSearchParams } from "react-router";
import { LoadingStatus } from "../../components/LoadingStatus";
import { CenteredLayout } from "../../components/layout/CenteredLayout";
import { safeRedirectPath } from "./redirect";
import { useSession } from "./session";

/**
 * Wraps the sign-in and registration pages. A signed-in user (including one who has just signed
 * in here) goes to `redirectTo`, if it is a safe in-app path, or the dashboard.
 */
export function GuestOnly() {
  const session = useSession();
  const [searchParams] = useSearchParams();

  if (session.data) {
    return <Navigate to={safeRedirectPath(searchParams.get("redirectTo"))} replace />;
  }
  return (
    <CenteredLayout>
      {/* If the session check failed, still show the form: signing in reports its own errors. */}
      {session.isPending ? <LoadingStatus label="Checking your session…" /> : <Outlet />}
    </CenteredLayout>
  );
}
