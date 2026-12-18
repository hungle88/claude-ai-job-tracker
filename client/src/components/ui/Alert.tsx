import type { ReactNode } from "react";
import { cx, FOCUS_RING } from "./cx";
import { CloseIcon, ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from "./icons";

export type AlertTone = "info" | "success" | "warning" | "error";

const TONES: Record<AlertTone, { box: string; icon: string; Icon: typeof InfoIcon }> = {
  info: { box: "border-blue-300 bg-blue-50 text-blue-950", icon: "text-blue-700", Icon: InfoIcon },
  success: {
    box: "border-green-300 bg-green-50 text-green-950",
    icon: "text-green-700",
    Icon: SuccessIcon,
  },
  warning: {
    box: "border-amber-300 bg-amber-50 text-amber-950",
    icon: "text-amber-700",
    Icon: WarningIcon,
  },
  error: { box: "border-red-300 bg-red-50 text-red-950", icon: "text-red-700", Icon: ErrorIcon },
};

interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  actions?: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

/**
 * A message box. Errors and warnings interrupt screen readers (role="alert"); info and success
 * wait politely (role="status"). Each tone has its own icon, so color is never the only signal.
 */
export function Alert({
  tone = "info",
  title,
  children,
  actions,
  onDismiss,
  className,
}: AlertProps) {
  const { box, icon, Icon } = TONES[tone];
  return (
    <div
      role={tone === "error" || tone === "warning" ? "alert" : "status"}
      className={cx("flex gap-3 rounded-md border p-4", box, className)}
    >
      <Icon className={cx("mt-0.5", icon)} />
      <div className="min-w-0 flex-1 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title && "mt-1")}>{children}</div>}
        {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className={cx("-m-1 self-start rounded-md p-1 hover:bg-black/5", FOCUS_RING)}
        >
          <CloseIcon className="size-4" />
          <span className="sr-only">Dismiss</span>
        </button>
      )}
    </div>
  );
}
