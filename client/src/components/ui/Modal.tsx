import { useEffect, useId, useRef } from "react";
import type { ReactNode, RefObject } from "react";
import { createPortal } from "react-dom";
import { cx, FOCUS_RING } from "./cx";
import { CloseIcon } from "./icons";
import { focusableIn, trapTab } from "./useFocusTrap";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** "drawer" slides in from the left edge (mobile navigation). */
  placement?: "center" | "drawer";
  /** Close when the dimmed backdrop is clicked. Escape and the close button always work. */
  closeOnBackdrop?: boolean;
  /** Focused on open; defaults to the first focusable element. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  role?: "dialog" | "alertdialog";
}

/** A modal dialog. Renders nothing while closed. */
export function Modal(props: ModalProps) {
  if (!props.open) return null;
  return createPortal(<ModalPanel {...props} />, document.body);
}

const SIZES = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" } as const;

function ModalPanel({
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  placement = "center",
  closeOnBackdrop = true,
  initialFocusRef,
  role = "dialog",
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropPressRef = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  // The latest onClose, without re-running the open/close effect when the parent re-renders.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const overlay = overlayRef.current;
    const panel = panelRef.current;
    if (!overlay || !panel) return;
    const returnFocusTo =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Everything else on the page becomes inert: unreachable by Tab, click or screen reader.
    const madeInert = Array.from(document.body.children).filter(
      (el) => el !== overlay && !el.hasAttribute("inert"),
    );
    for (const el of madeInert) el.setAttribute("inert", "");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    (initialFocusRef?.current ?? focusableIn(panel)[0] ?? panel).focus();

    return () => {
      for (const el of madeInert) el.removeAttribute("inert");
      document.body.style.overflow = previousOverflow;
      if (returnFocusTo?.isConnected) returnFocusTo.focus();
    };
    // Runs once per opening; initialFocusRef is read only at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={overlayRef}
      className={cx(
        "fixed inset-0 z-50 bg-slate-900/50",
        placement === "center" && "flex items-end justify-center p-4 sm:items-center",
      )}
      onMouseDown={(event) => {
        backdropPressRef.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        // Only a press and release both on the backdrop closes: not a drag out of the panel.
        if (closeOnBackdrop && backdropPressRef.current && event.target === event.currentTarget) {
          onCloseRef.current();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onCloseRef.current();
        } else if (panelRef.current) {
          trapTab(event, panelRef.current);
        }
      }}
    >
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cx(
          "flex max-h-full flex-col bg-white shadow-xl focus:outline-none",
          placement === "center"
            ? cx("w-full rounded-lg", SIZES[size])
            : "fixed inset-y-0 left-0 w-72 max-w-[85vw]",
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-slate-900">
              {title}
            </h2>
            {description && (
              <div id={descriptionId} className="mt-1 text-sm text-slate-700">
                {description}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onCloseRef.current();
            }}
            className={cx("-m-1 rounded-md p-1 text-slate-600 hover:bg-slate-100", FOCUS_RING)}
          >
            <CloseIcon />
            <span className="sr-only">Close</span>
          </button>
        </div>
        {children !== undefined && <div className="overflow-y-auto px-5 py-4">{children}</div>}
        {footer && (
          <div className="mt-auto flex flex-wrap justify-end gap-3 border-t border-slate-200 px-5 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
