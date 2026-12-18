import { useRef } from "react";
import type { ReactNode } from "react";
import { Button } from "./Button";
import { Modal } from "./Modal";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  cancelLabel?: string;
  /** "danger" for destructive actions (delete); "primary" otherwise. */
  tone?: "danger" | "primary";
  /** The action is running: both buttons wait and the dialog can't be dismissed. */
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Extra content, such as an Alert when the action failed. */
  children?: ReactNode;
}

/** Asks before an action. Focus starts on Cancel, so a stray Enter never confirms. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  pendingLabel,
  cancelLabel = "Cancel",
  tone = "danger",
  pending = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dismiss = () => {
    if (!pending) onCancel();
  };

  return (
    <Modal
      open={open}
      onClose={dismiss}
      title={title}
      description={description}
      size="sm"
      role="alertdialog"
      closeOnBackdrop={!pending}
      initialFocusRef={cancelRef}
      footer={
        <>
          <Button ref={cancelRef} variant="secondary" onClick={dismiss} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button variant={tone} loading={pending} loadingText={pendingLabel} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
