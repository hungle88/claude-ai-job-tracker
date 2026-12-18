import { Link } from "react-router";
import { usePageTitle } from "../lib/usePageTitle";

/** The 404 message, for use inside any layout (an unknown path or a malformed record id). */
export function NotFoundContent() {
  usePageTitle("Page not found");
  return (
    <section className="space-y-4 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-slate-700">The page you are looking for does not exist.</p>
      <Link to="/dashboard" className="font-medium text-indigo-700 underline underline-offset-2">
        Go to the dashboard
      </Link>
    </section>
  );
}
