import type { InputHTMLAttributes, Ref } from "react";
import { cx, FOCUS_RING } from "./cx";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "children"> {
  label: string;
  ref?: Ref<HTMLInputElement>;
}

/** A native checkbox with its label; the whole label is the click target. Space toggles it. */
export function Checkbox({ label, className, ref, ...rest }: CheckboxProps) {
  return (
    <label
      className={cx(
        "flex cursor-pointer items-center gap-2 py-1 text-sm text-slate-900",
        className,
      )}
    >
      <input
        {...rest}
        ref={ref}
        type="checkbox"
        className={cx("size-4 shrink-0 rounded-sm border-slate-500 accent-indigo-600", FOCUS_RING)}
      />
      {label}
    </label>
  );
}
