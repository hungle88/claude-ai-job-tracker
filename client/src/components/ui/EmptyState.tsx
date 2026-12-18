import type { ReactNode } from "react";
import type { HeadingLevel } from "./Card";
import { InboxIcon } from "./icons";

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  headingLevel?: HeadingLevel;
}

/** Shown when a list or section has nothing in it, ideally with the action that fills it. */
export function EmptyState({
  title,
  description,
  action,
  icon = <InboxIcon className="size-8" />,
  headingLevel = 2,
}: EmptyStateProps) {
  const Heading = `h${String(headingLevel)}` as "h2" | "h3" | "h4";
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="text-slate-500">{icon}</div>
      <Heading className="mt-3 text-base font-semibold text-slate-900">{title}</Heading>
      {description && <div className="mt-1 max-w-md text-sm text-slate-600">{description}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
