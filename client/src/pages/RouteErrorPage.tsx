import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { ApiError, errorMessage } from "../api/http";
import { Button, buttonClasses } from "../components/ui/Button";
import { ErrorIcon } from "../components/ui/icons";
import { usePageTitle } from "../lib/usePageTitle";
import { NotFoundContent } from "./NotFoundPage";

/**
 * Shown when a route throws while rendering. Inside the signed-in app it replaces only the page,
 * so the navigation stays usable. Never shows stack traces or raw error text.
 */
export function RouteErrorPage() {
  const error = useRouteError();
  usePageTitle("Something went wrong");

  const notFound =
    (isRouteErrorResponse(error) && error.status === 404) ||
    (error instanceof ApiError && error.status === 404);
  if (notFound) return <NotFoundContent />;

  return (
    <section role="alert" className="mx-auto max-w-md space-y-4 py-6 text-center">
      <ErrorIcon className="mx-auto size-10 text-red-700" />
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Something went wrong</h1>
      <p className="text-slate-700">
        {error instanceof ApiError
          ? errorMessage(error)
          : "This page hit an unexpected error. Reloading usually fixes it."}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button
          onClick={() => {
            window.location.reload();
          }}
        >
          Reload page
        </Button>
        <Link to="/dashboard" className={buttonClasses({ variant: "secondary" })}>
          Go to the dashboard
        </Link>
      </div>
    </section>
  );
}
