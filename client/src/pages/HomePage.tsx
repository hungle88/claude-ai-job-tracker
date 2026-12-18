import { useQuery } from "@tanstack/react-query";
import { getReadiness } from "../api/health";

function ApiStatus() {
  const { isPending, isError } = useQuery({
    queryKey: ["health", "ready"],
    queryFn: ({ signal }) => getReadiness(signal),
    retry: false,
  });

  if (isPending) return <span className="text-slate-500">Checking server…</span>;
  if (isError) return <span className="text-red-600">Server unavailable</span>;
  return <span className="text-emerald-600">Server online</span>;
}

export function HomePage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">CareerTrack AI</h1>
      <p className="text-slate-600">Track your job applications and get AI help along the way.</p>
      <p className="text-sm" role="status" aria-live="polite">
        <ApiStatus />
      </p>
    </section>
  );
}
