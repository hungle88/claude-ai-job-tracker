import { usePageTitle } from "../lib/usePageTitle";
import { EmptyState } from "./ui/EmptyState";

interface UnavailableFeatureProps {
  title: string;
  description: string;
}

/**
 * A page whose feature ships in a later phase: a real heading and an honest note, with no fake
 * data and no controls that do nothing.
 */
export function UnavailableFeature({ title, description }: UnavailableFeatureProps) {
  usePageTitle(title);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-slate-700">{description}</p>
      </div>
      <EmptyState title="This feature isn’t available yet" />
    </div>
  );
}
