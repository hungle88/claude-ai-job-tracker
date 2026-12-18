import { Link } from "react-router";
import { buttonClasses } from "../components/ui/Button";
import { usePageTitle } from "../lib/usePageTitle";

/** The 404 message, for use inside any layout (an unknown path or a malformed record id). */
export function NotFoundContent() {
  usePageTitle("Page not found");
  return (
    <section className="space-y-4 py-6 text-center">
      <p className="text-sm font-semibold text-indigo-700">404</p>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Page not found</h1>
      <p className="text-slate-700">The page you are looking for does not exist.</p>
      <Link to="/dashboard" className={buttonClasses({ variant: "secondary" })}>
        Go to the dashboard
      </Link>
    </section>
  );
}
