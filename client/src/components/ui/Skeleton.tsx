import { cx } from "./cx";

/** A grey placeholder bar for loading layouts. Decorative: announce loading separately. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("block h-4 rounded bg-slate-200 motion-safe:animate-pulse", className)}
    />
  );
}
