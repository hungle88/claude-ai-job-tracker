import { isRouteErrorResponse, Link, useRouteError } from "react-router";

export function RouteErrorPage() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : "Something went wrong. Please try again.";

  return (
    <section role="alert" className="mx-auto max-w-md space-y-4 py-16 text-center">
      <h1 className="text-2xl font-bold">Unexpected error</h1>
      <p className="text-slate-600">{message}</p>
      <Link to="/" className="font-medium text-indigo-600 hover:underline">
        Go home
      </Link>
    </section>
  );
}
