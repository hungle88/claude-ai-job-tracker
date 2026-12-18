import type { InputHTMLAttributes, ReactNode, Ref } from "react";
import { cx } from "./cx";
import { controlClasses, Field } from "./Field";
import type { FieldProps } from "./Field";

export interface InputProps
  extends FieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className" | "required"> {
  inputClassName?: string;
  /** A control inside the field's right edge, such as a show-password button. */
  trailing?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

/** A labelled text input; spread React Hook Form's `register()` into it. */
export function Input({
  label,
  hint,
  error,
  required,
  className,
  inputClassName,
  trailing,
  ref,
  ...rest
}: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(control) => (
        <div className="relative">
          <input
            {...rest}
            {...control}
            ref={ref}
            className={controlClasses(
              Boolean(error),
              cx(trailing ? "pr-20" : undefined, inputClassName),
            )}
          />
          {trailing && (
            <div className="absolute inset-y-0 right-0 flex items-center pr-1.5">{trailing}</div>
          )}
        </div>
      )}
    </Field>
  );
}
