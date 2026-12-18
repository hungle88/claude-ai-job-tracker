import type { Ref, TextareaHTMLAttributes } from "react";
import { controlClasses, Field } from "./Field";
import type { FieldProps } from "./Field";

interface TextareaProps
  extends
    FieldProps,
    Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "className" | "required"> {
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({
  label,
  hint,
  error,
  required,
  className,
  rows = 4,
  ref,
  ...rest
}: TextareaProps) {
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {(control) => (
        <textarea
          {...rest}
          {...control}
          ref={ref}
          rows={rows}
          className={controlClasses(Boolean(error), "resize-y")}
        />
      )}
    </Field>
  );
}
