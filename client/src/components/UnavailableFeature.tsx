import { usePageTitle } from "../lib/usePageTitle";

interface UnavailableFeatureProps {
  title: string;
  description: string;
}

/**
 * A page whose feature ships in a later phase: a real heading and an honest note, with no
 * fake data and no controls that do nothing.
 */
export function UnavailableFeature({ title, description }: UnavailableFeatureProps) {
  usePageTitle(title);
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-slate-700">{description}</p>
      <p className="rounded-md border border-slate-300 bg-white p-4 text-sm text-slate-700">
        This feature isn&rsquo;t available yet.
      </p>
    </section>
  );
}
