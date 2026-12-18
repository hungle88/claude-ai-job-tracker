import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { ApiError, errorMessage } from "../api/http";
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
    <section role="alert" className="mx-auto max-w-md space-y-4 py-8 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-slate-700">
        {error instanceof ApiError
          ? errorMessage(error)
          : "This page hit an unexpected error. Reloading usually fixes it."}
      </p>
      <div className="flex justify-center gap-4">
        <button
          type="button"
          onClick={() => {
            window.location.reload();
          }}
          className="rounded-md bg-indigo-700 px-4 py-2 font-semibold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700"
        >
          Reload page
        </button>
        <Link
          to="/dashboard"
          className="self-center font-medium text-indigo-700 underline underline-offset-2"
        >
          Go to the dashboard
        </Link>
      </div>
    </section>
  );
}
