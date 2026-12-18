import { NavLink } from "react-router";
import { useId } from "react";
import { cx, FOCUS_RING } from "../ui/cx";
import { BriefcaseIcon, DocumentIcon, HomeIcon, PenIcon } from "../ui/icons";

const NAV_GROUPS = [
  {
    heading: undefined,
    items: [
      { to: "/dashboard", label: "Dashboard", Icon: HomeIcon },
      { to: "/applications", label: "Applications", Icon: BriefcaseIcon },
    ],
  },
  {
    heading: "AI tools",
    items: [
      { to: "/ai/resume-analysis", label: "Resume analysis", Icon: DocumentIcon },
      { to: "/ai/cover-letter", label: "Cover letter", Icon: PenIcon },
    ],
  },
] as const;

function NavGroup({
  heading,
  items,
  onNavigate,
}: (typeof NAV_GROUPS)[number] & { onNavigate?: () => void }) {
  const headingId = useId();
  return (
    <div>
      {heading && (
        // Not a heading element: the sidebar comes before the page's h1 in the document.
        <p
          id={headingId}
          className="mb-1 px-3 text-xs font-semibold tracking-wide text-slate-600 uppercase"
        >
          {heading}
        </p>
      )}
      <ul aria-labelledby={heading ? headingId : undefined} className="space-y-1">
        {items.map(({ to, label, Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cx(
                  "flex items-center gap-3 rounded-md border-l-4 px-3 py-2 text-sm",
                  FOCUS_RING,
                  isActive
                    ? "border-indigo-700 bg-indigo-50 font-semibold text-indigo-900"
                    : "border-transparent font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                )
              }
            >
              <Icon />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The app's main navigation, used by the desktop sidebar and the mobile drawer. The current page
 * gets aria-current="page", a left bar and bold text, so color is never the only signal.
 */
export function MainNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="space-y-6">
      {NAV_GROUPS.map((group) => (
        <NavGroup key={group.heading ?? "main"} {...group} onNavigate={onNavigate} />
      ))}
    </nav>
  );
}
