/** A polite, screen-reader-announced loading message. */
export function LoadingStatus({ label }: { label: string }) {
  return (
    <p role="status" aria-live="polite" className="py-16 text-center text-slate-600">
      {label}
    </p>
  );
}
