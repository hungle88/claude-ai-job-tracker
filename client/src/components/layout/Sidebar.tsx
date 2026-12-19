import { Link } from "react-router";
import { cx, FOCUS_RING } from "../ui/cx";
import { MainNav } from "./navigation";

export function Brand() {
  return (
    <Link
      to="/dashboard"
      className={cx("rounded-md text-lg font-bold tracking-tight text-indigo-700", FOCUS_RING)}
    >
      Claude AI Job Tracker
    </Link>
  );
}

/** The desktop sidebar (1024 px and wider). Smaller screens use MobileNav. */
export function Sidebar() {
  return (
    <aside className="hidden border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
      <div className="flex h-16 shrink-0 items-center px-6">
        <Brand />
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <MainNav />
      </div>
    </aside>
  );
}
