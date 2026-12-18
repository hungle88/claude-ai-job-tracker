import { useId } from "react";
import type { ReactNode } from "react";
import { cx } from "./cx";
import { ErrorIcon } from "./icons";

export interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
}

export interface ControlProps {
  id: string;
  required?: boolean;
  "aria-required"?: true;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
}

/**
 * Label, hint and error around one form control. The control gets an id matching the label, and
 * the hint and error are linked to it with aria-describedby (hint first, then error).
 */
export function Field({
  label,
  hint,
  error,
  required,
  className,
  children,
}: FieldProps & { children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = cx(hint && hintId, error && errorId);

  return (
    <div className={cx("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-slate-900">
        {label}
        {required && (
          <span aria-hidden="true" className="text-red-700">
            {" "}
            *
          </span>
        )}
      </label>
      {hint && (
        <p id={hintId} className="text-sm text-slate-600">
          {hint}
        </p>
      )}
      {children({
        id,
        required,
        "aria-required": required ? true : undefined,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {error && (
        <p id={errorId} className="flex items-start gap-1.5 text-sm text-red-700">
          <ErrorIcon className="mt-px size-4" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Shared control styling. Borders are slate-500 to meet the 3:1 non-text contrast minimum. */
export function controlClasses(invalid: boolean, className?: string): string {
  return cx(
    "block w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs",
    "placeholder:text-slate-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-600",
    "focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-indigo-600",
    invalid ? "border-red-700" : "border-slate-500",
    className,
  );
}
