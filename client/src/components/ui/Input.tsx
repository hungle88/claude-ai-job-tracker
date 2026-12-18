import type { InputHTMLAttributes, Ref } from "react";
import { controlClasses, Field } from "./Field";
import type { FieldProps } from "./Field";

interface InputProps
  extends FieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className" | "required"> {
  inputClassName?: string;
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
  ref,
  ...rest
}: InputProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(control) => (
        <input
          {...rest}
          {...control}
          ref={ref}
          className={controlClasses(Boolean(error), inputClassName)}
        />
      )}
    </Field>
  );
}
