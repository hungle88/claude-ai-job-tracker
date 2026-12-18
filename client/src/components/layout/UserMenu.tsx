import { useEffect, useId, useRef, useState } from "react";
import type { User } from "../../features/auth/api";
import { Button } from "../ui/Button";
import { cx, FOCUS_RING } from "../ui/cx";
import { ChevronDownIcon, LogoutIcon } from "../ui/icons";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

interface UserMenuProps {
  user: User;
  onLogout: () => void;
  logoutPending: boolean;
}

/**
 * The account disclosure: a button that shows the user's details and Log out. Escape, a click
 * outside or tabbing away closes it; Escape returns focus to the button.
 */
export function UserMenu({ user, onLogout, logoutPending }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(event) => {
        // Focus moved to something outside the menu (e.g. tabbing past Log out): close it.
        // A null relatedTarget (click on a non-focusable area) is handled by pointerdown.
        const next = event.relatedTarget;
        if (next instanceof Node && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className={cx(
          "flex items-center gap-2 rounded-md p-1.5 text-sm hover:bg-slate-100",
          FOCUS_RING,
        )}
      >
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-800"
        >
          {initials(user.name)}
        </span>
        <span className="sr-only font-medium text-slate-800 sm:not-sr-only">{user.name}</span>
        <span className="sr-only">, account menu</span>
        <ChevronDownIcon className="size-4 text-slate-600" />
      </button>
      {open && (
        <div
          id={panelId}
          className="absolute right-0 z-40 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
        >
          <div className="border-b border-slate-200 px-3 pt-1 pb-3">
            <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-sm text-slate-600">{user.email}</p>
          </div>
          <div className="pt-2">
            <Button
              variant="ghost"
              fullWidth
              loading={logoutPending}
              loadingText="Logging out…"
              onClick={onLogout}
              className="justify-start"
            >
              <LogoutIcon className="size-4" />
              Log out
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
