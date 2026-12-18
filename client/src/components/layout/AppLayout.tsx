import { NavLink, Outlet } from "react-router";
import { ErrorAlert } from "../ErrorAlert";
import { useLogout, useSession } from "../../features/auth/session";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/applications", label: "Applications" },
  { to: "/ai/resume-analysis", label: "Resume analysis" },
  { to: "/ai/cover-letter", label: "Cover letter" },
] as const;

/** The signed-in frame: header, navigation (aria-current on the active link) and log out. */
export function AppLayout() {
  const { data: user } = useSession();
  const logout = useLogout();

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <NavLink to="/dashboard" className="text-lg font-semibold text-indigo-700">
            CareerTrack AI
          </NavLink>
          <nav aria-label="Main" className="flex-1">
            <ul className="flex flex-wrap gap-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      `block rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                        isActive
                          ? "bg-indigo-50 text-indigo-800 underline underline-offset-4"
                          : "text-slate-700 hover:bg-slate-100"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-3">
            {user && <span className="text-sm text-slate-700">{user.name}</span>}
            <button
              type="button"
              onClick={() => {
                logout.mutate();
              }}
              disabled={logout.isPending}
              className="rounded-md border border-slate-400 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-60"
            >
              {logout.isPending ? "Logging out…" : "Log out"}
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {logout.isError && (
          <div className="mb-6">
            <ErrorAlert title="Could not log out" error={logout.error} />
          </div>
        )}
        <Outlet />
      </main>
    </>
  );
}
