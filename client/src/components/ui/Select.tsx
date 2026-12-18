import type { Ref, SelectHTMLAttributes } from "react";
import { controlClasses, Field } from "./Field";
import type { FieldProps } from "./Field";

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps
  extends
    FieldProps,
    Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "className" | "required" | "children"> {
  options: readonly SelectOption[];
  /** An empty first option (value ""), e.g. "Any status" or "Select…". */
  placeholder?: string;
  ref?: Ref<HTMLSelectElement>;
}

/** A labelled native select: full keyboard and screen reader support for free. */
export function Select({
  label,
  hint,
  error,
  required,
  className,
  options,
  placeholder,
  ref,
  ...rest
}: SelectProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(control) => (
        <select {...rest} {...control} ref={ref} className={controlClasses(Boolean(error), "pr-8")}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
