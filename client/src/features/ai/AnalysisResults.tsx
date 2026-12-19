import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { Badge } from "../../components/ui/Badge";
import { Card } from "../../components/ui/Card";
import type { JobAnalysis } from "./api";

function Quote({ children }: { children: string }) {
  return (
    <blockquote className="mt-1 border-l-4 border-slate-300 pl-3 text-sm text-slate-700">
      <span className="sr-only">From your resume: </span>“{children}”
    </blockquote>
  );
}

function Section<T>({
  title,
  items,
  empty,
  ordered = false,
  render,
}: {
  title: string;
  items: T[];
  empty: string;
  ordered?: boolean;
  render: (item: T) => ReactNode;
}) {
  const List = ordered ? "ol" : "ul";
  return (
    <Card title={title} headingLevel={3}>
      <div className="px-5 py-4">
        {items.length === 0 ? (
          <p className="text-sm text-slate-700">{empty}</p>
        ) : (
          <List className={ordered ? "list-decimal space-y-3 pl-5" : "space-y-3"}>
            {items.map((item, index) => (
              <li key={index}>{render(item)}</li>
            ))}
          </List>
        )}
      </div>
    </Card>
  );
}

/** The analysis, section by section. Takes focus when it appears, so it is announced. */
export function AnalysisResults({ analysis }: { analysis: JobAnalysis }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [analysis]);

  return (
    <section aria-labelledby="analysis-results" className="space-y-4">
      <div>
        <h2
          id="analysis-results"
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-semibold text-slate-900 focus:outline-none"
        >
          Analysis results
        </h2>
        <p className="mt-1 text-sm text-slate-700">
          Written by AI. Matches and strengths are shown only with a quote found in your resume;
          check the rest against your own experience before you act on it.
        </p>
      </div>

      <Card title="Summary" headingLevel={3}>
        <p className="px-5 py-4 text-slate-800">{analysis.summary}</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section
          title="Matching skills"
          items={analysis.matchingSkills}
          empty="No requirements were matched with evidence from your resume."
          render={(item) => (
            <>
              <p className="font-medium text-slate-900">{item.skill}</p>
              <Quote>{item.evidence}</Quote>
            </>
          )}
        />
        <Section
          title="Missing or unverified skills"
          items={analysis.missingSkills}
          empty="None found."
          render={(item) => (
            <>
              <p className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                {item.skill}
                <Badge tone={item.status === "missing" ? "danger" : "warning"}>
                  {item.status === "missing" ? "Missing" : "Unverified"}
                </Badge>
              </p>
              <p className="mt-1 text-sm text-slate-700">{item.note}</p>
            </>
          )}
        />
        <Section
          title="Strengths"
          items={analysis.strengths}
          empty="None found."
          render={(item) => (
            <>
              <p className="font-medium text-slate-900">{item.point}</p>
              <Quote>{item.evidence}</Quote>
            </>
          )}
        />
        <Section
          title="Experience gaps"
          items={analysis.experienceGaps}
          empty="None found."
          render={(item) => (
            <>
              <p className="font-medium text-slate-900">{item.requirement}</p>
              <p className="mt-1 text-sm text-slate-700">{item.gap}</p>
            </>
          )}
        />
      </div>

      <Section
        title="Recommendations"
        items={analysis.recommendations}
        empty="No recommendations."
        ordered
        render={(item) => (
          <>
            <p className="font-medium text-slate-900">{item.action}</p>
            <p className="mt-1 text-sm text-slate-700">{item.reason}</p>
          </>
        )}
      />
    </section>
  );
}
