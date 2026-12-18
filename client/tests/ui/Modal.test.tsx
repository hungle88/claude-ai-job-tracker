import { useRef, useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Modal } from "../../src/components/ui/Modal";

function Harness({
  closeOnBackdrop,
  withInitialFocus = false,
}: {
  closeOnBackdrop?: boolean;
  withInitialFocus?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const secondRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open
      </button>
      <button type="button">Behind</button>
      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
        }}
        title="Edit notes"
        description="Changes are saved when you press Save."
        closeOnBackdrop={closeOnBackdrop}
        initialFocusRef={withInitialFocus ? secondRef : undefined}
        footer={
          <>
            <button type="button">First</button>
            <button type="button" ref={secondRef}>
              Second
            </button>
          </>
        }
      >
        <input aria-label="Notes" />
      </Modal>
    </>
  );
}

async function openModal(props: Parameters<typeof Harness>[0] = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  await user.click(screen.getByRole("button", { name: "Open" }));
  return { user, dialog: screen.getByRole("dialog", { name: "Edit notes" }) };
}

describe("Modal", () => {
  it("is a labelled, described modal dialog", async () => {
    const { dialog } = await openModal();
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAccessibleDescription("Changes are saved when you press Save.");
    expect(within(dialog).getByRole("heading", { level: 2, name: "Edit notes" })).toBeVisible();
  });

  it("renders nothing while closed", () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("moves focus to the first control, or to initialFocusRef", async () => {
    const { dialog } = await openModal();
    expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();
  });

  it("focuses initialFocusRef when given", async () => {
    const { dialog } = await openModal({ withInitialFocus: true });
    expect(within(dialog).getByRole("button", { name: "Second" })).toHaveFocus();
  });

  it("keeps Tab and Shift+Tab inside the dialog", async () => {
    const { user, dialog } = await openModal();
    const close = within(dialog).getByRole("button", { name: "Close" });
    const second = within(dialog).getByRole("button", { name: "Second" });

    await user.tab(); // Notes
    await user.tab(); // First
    await user.tab(); // Second
    expect(second).toHaveFocus();
    await user.tab(); // wraps
    expect(close).toHaveFocus();
    await user.tab({ shift: true }); // wraps backwards
    expect(second).toHaveFocus();
  });

  it("makes the rest of the page inert while open, and restores it", async () => {
    const { user } = await openModal();
    const behind = screen.getByRole("button", { name: "Behind", hidden: true });
    expect(behind.closest("[inert]")).not.toBeNull();
    await user.keyboard("{Escape}");
    expect(behind.closest("[inert]")).toBeNull();
  });

  it("closes on Escape and returns focus to the opener", async () => {
    const { user } = await openModal();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });

  it("closes with the close button and returns focus", async () => {
    const { user, dialog } = await openModal();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
  });

  it("closes on a backdrop click, but not on a click inside", async () => {
    const { user, dialog } = await openModal();
    await user.click(within(dialog).getByRole("textbox", { name: "Notes" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    const backdrop = dialog.parentElement as HTMLElement;
    await user.click(backdrop);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("ignores backdrop clicks when closeOnBackdrop is false", async () => {
    const { user, dialog } = await openModal({ closeOnBackdrop: false });
    await user.click(dialog.parentElement as HTMLElement);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("locks page scrolling while open", async () => {
    const { user } = await openModal();
    expect(document.body.style.overflow).toBe("hidden");
    await user.keyboard("{Escape}");
    expect(document.body.style.overflow).toBe("");
  });
});
