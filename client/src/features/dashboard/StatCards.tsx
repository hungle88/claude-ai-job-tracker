import type { Dashboard } from "./api";

const weekStart = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC", // a calendar date: never shift it
});

/** "2026-12-14" → "Mon, Dec 14". */
export function formatWeekStart(isoDate: string): string {
  return weekStart.format(new Date(`${isoDate}T00:00:00Z`));
}

export function StatCards({ stats }: { stats: Dashboard["stats"] }) {
  const cards = [
    { label: "Total applications", value: stats.total, hint: "Every status" },
    {
      label: "Applied this week",
      value: stats.appliedThisWeek,
      hint: `Since ${formatWeekStart(stats.week.start)}`,
    },
    { label: "Active", value: stats.active, hint: "Applied, screening, interview or offer" },
    { label: "Screening", value: stats.byStatus.SCREENING, hint: "In screening now" },
    { label: "Interviews", value: stats.byStatus.INTERVIEW, hint: "At the interview stage now" },
    { label: "Offers", value: stats.byStatus.OFFER, hint: "Holding an offer now" },
    { label: "Rejections", value: stats.byStatus.REJECTED, hint: "Marked as rejected" },
  ];

  return (
    <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="flex flex-col rounded-lg border border-slate-200 bg-white p-4 shadow-xs"
        >
          <dt className="text-sm font-medium text-slate-700">{card.label}</dt>
          <dd className="order-first text-3xl font-semibold text-slate-900 tabular-nums">
            {card.value}
          </dd>
          <dd className="mt-1 text-xs text-slate-600">{card.hint}</dd>
        </div>
      ))}
    </dl>
  );
}
