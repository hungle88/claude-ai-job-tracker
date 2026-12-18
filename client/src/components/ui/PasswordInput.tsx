import { useCallback, useEffect, useRef, useState } from "react";
import type { Ref } from "react";
import { cx, FOCUS_RING } from "./cx";
import { Input } from "./Input";
import type { InputProps } from "./Input";

type PasswordInputProps = Omit<InputProps, "type" | "trailing">;

/** Passes an element to both our ref and the caller's (React Hook Form's register ref). */
function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/**
 * A password field with a Show/Hide button. The change is announced to screen readers, and the
 * password is hidden again on submit so browsers and password managers still treat it as one.
 */
export function PasswordInput({ ref, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const setRefs = useCallback(
    (element: HTMLInputElement | null) => {
      inputRef.current = element;
      assignRef(ref, element);
    },
    [ref],
  );

  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const hide = () => {
      setVisible(false);
    };
    form.addEventListener("submit", hide);
    return () => {
      form.removeEventListener("submit", hide);
    };
  }, []);

  const toggle = () => {
    const next = !visible;
    setVisible(next);
    setAnnouncement(next ? "Your password is shown." : "Your password is hidden.");
  };

  return (
    <>
      <Input
        {...props}
        ref={setRefs}
        type={visible ? "text" : "password"}
        // Typed text is never auto-corrected or capitalised, even while shown as plain text.
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        trailing={
          <button
            type="button"
            // The full name for assistive technology; it contains the visible word (WCAG 2.5.3).
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={toggle}
            className={cx(
              "rounded px-2 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-50",
              FOCUS_RING,
            )}
          >
            {visible ? "Hide" : "Show"}
          </button>
        }
      />
      <span role="status" className="sr-only">
        {announcement}
      </span>
    </>
  );
}
