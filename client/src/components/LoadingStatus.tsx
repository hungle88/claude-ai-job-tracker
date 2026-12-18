import { Spinner } from "./ui/Spinner";

/** A page-level loading state, announced to screen readers. */
export function LoadingStatus({ label }: { label: string }) {
  return (
    <div className="flex justify-center py-12">
      <Spinner label={label} showLabel />
    </div>
  );
}
