import { Navigate, Outlet, useLocation } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { LoadingStatus } from "../../components/LoadingStatus";
import { CenteredLayout } from "../../components/layout/CenteredLayout";
import { loginPathFor } from "./redirect";
import { useSession } from "./session";

/** Renders child routes only for a signed-in user; otherwise sends them to log in and back. */
export function RequireAuth() {
  const session = useSession();
  const location = useLocation();

  // Keep showing the app if a background re-check fails; the user is still signed in.
  if (session.data) return <Outlet />;
  if (session.isPending) {
    return (
      <CenteredLayout>
        <LoadingStatus label="Checking your session…" />
      </CenteredLayout>
    );
  }
  if (session.isError) {
    // Not a 401 (that is data: null): the server or network failed, so don't pretend the user
    // is signed out.
    return (
      <CenteredLayout>
        <ErrorAlert
          title="Could not check your session"
          error={session.error}
          onRetry={() => {
            void session.refetch();
          }}
        />
      </CenteredLayout>
    );
  }
  return <Navigate to={loginPathFor(location)} replace />;
}
