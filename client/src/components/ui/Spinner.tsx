import { cx } from "./cx";

interface SpinnerProps {
  /** Announced to screen readers (and shown when showLabel is set). */
  label?: string;
  showLabel?: boolean;
  size?: "sm" | "md";
  /** Inside a control that already says it is busy (Button): no status role or label. */
  decorative?: boolean;
  className?: string;
}

const SIZES = { sm: "size-4", md: "size-6" } as const;

function SpinnerGraphic({ size }: { size: "sm" | "md" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cx("shrink-0 motion-safe:animate-spin", SIZES[size])}
    >
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path
        d="M21.5 12A9.5 9.5 0 0012 2.5"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A loading indicator. Spins only when the user hasn't asked for reduced motion. */
export function Spinner({
  label = "Loading",
  showLabel = false,
  size = "md",
  decorative = false,
  className,
}: SpinnerProps) {
  if (decorative) return <SpinnerGraphic size={size} />;
  return (
    <span role="status" className={cx("inline-flex items-center gap-2 text-slate-700", className)}>
      <SpinnerGraphic size={size} />
      <span className={showLabel ? "text-sm" : "sr-only"}>{label}</span>
    </span>
  );
}
