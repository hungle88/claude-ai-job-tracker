import { useId } from "react";
import type { ReactNode } from "react";
import { cx } from "./cx";

export type HeadingLevel = 2 | 3 | 4;

interface CardProps {
  title?: string;
  /** Keep headings in order: 2 directly under the page's h1. */
  headingLevel?: HeadingLevel;
  description?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** A bordered panel. With a title it is a labelled `section` region. */
export function Card({
  title,
  headingLevel = 2,
  description,
  actions,
  footer,
  children,
  className,
}: CardProps) {
  const titleId = useId();
  const Heading = `h${String(headingLevel)}` as "h2" | "h3" | "h4";
  const hasHeader = Boolean(title ?? actions);

  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      className={cx("rounded-lg border border-slate-200 bg-white shadow-xs", className)}
    >
      {hasHeader && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            {title && (
              <Heading id={titleId} className="text-base font-semibold text-slate-900">
                {title}
              </Heading>
            )}
            {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
        </div>
      )}
      {children !== undefined && <div className="px-5 py-4">{children}</div>}
      {footer && (
        <div className="rounded-b-lg border-t border-slate-200 bg-slate-50 px-5 py-3">{footer}</div>
      )}
    </section>
  );
}
