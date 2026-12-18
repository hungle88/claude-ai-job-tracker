import { useState } from "react";
import { Outlet } from "react-router";
import { useLogout, useSession } from "../../features/auth/session";
import { ErrorAlert } from "../ErrorAlert";
import { cx, FOCUS_RING } from "../ui/cx";
import { MenuIcon } from "../ui/icons";
import { MobileNav } from "./MobileNav";
import { Brand, Sidebar } from "./Sidebar";
import { UserMenu } from "./UserMenu";

/** The signed-in shell: sidebar (desktop) or drawer (mobile), header with the user menu, content. */
export function AppLayout() {
  const { data: user } = useSession();
  const logout = useLogout();
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={navOpen}
            onClick={() => {
              setNavOpen(true);
            }}
            className={cx(
              "-ml-1.5 rounded-md p-1.5 text-slate-700 hover:bg-slate-100 lg:hidden",
              FOCUS_RING,
            )}
          >
            <MenuIcon className="size-6" />
            <span className="sr-only">Open navigation</span>
          </button>
          <div className="lg:hidden">
            <Brand />
          </div>
          <div className="ml-auto">
            {user && (
              <UserMenu
                user={user}
                onLogout={() => {
                  logout.mutate();
                }}
                logoutPending={logout.isPending}
              />
            )}
          </div>
        </header>
        <main id="main" className="flex-1 px-4 py-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            {logout.isError && (
              <ErrorAlert title="Could not log out" error={logout.error} className="mb-6" />
            )}
            <Outlet />
          </div>
        </main>
      </div>
      <MobileNav
        open={navOpen}
        onClose={() => {
          setNavOpen(false);
        }}
      />
    </div>
  );
}
