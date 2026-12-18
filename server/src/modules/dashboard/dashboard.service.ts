import type { Prisma } from "../../generated/prisma/client.js";
import { ApplicationStatus } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";

/** Applied for and still open: not Saved (not yet applied), Rejected or Withdrawn. */
export const ACTIVE_STATUSES = [
  ApplicationStatus.APPLIED,
  ApplicationStatus.SCREENING,
  ApplicationStatus.INTERVIEW,
  ApplicationStatus.OFFER,
] as const;

export const RECENT_LIMIT = 5;

export interface Week {
  /** Monday of the current week, "YYYY-MM-DD", in the user's time zone. */
  start: string;
  /** Today, "YYYY-MM-DD", in the user's time zone. */
  end: string;
  timeZone: string;
}

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/**
 * The current ISO week (Monday first) up to today, as calendar dates in `timeZone`. A date's
 * week depends on where the user is: 00:30 on Monday in Berlin is still Sunday in UTC.
 */
export function currentWeek(now: Date, timeZone: string): Week {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  const part = (type: "year" | "month" | "day") =>
    Number(format.formatToParts(now).find((p) => p.type === type)?.value);
  // Today's calendar date in that zone, as UTC midnight, so date arithmetic has no DST effects.
  const today = new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
  const daysSinceMonday = (today.getUTCDay() + 6) % 7;
  const monday = new Date(today.getTime() - daysSinceMonday * 86_400_000);
  return {
    start: isoDate(monday),
    end: isoDate(today),
    timeZone: format.resolvedOptions().timeZone,
  };
}

const recentSelect = {
  id: true,
  company: true,
  jobTitle: true,
  status: true,
  appliedDate: true,
  createdAt: true,
} as const satisfies Prisma.JobApplicationSelect;

type RecentRow = Prisma.JobApplicationGetPayload<{ select: typeof recentSelect }>;

export type RecentApplication = Omit<RecentRow, "appliedDate"> & { appliedDate: string | null };

export interface DashboardStats {
  stats: {
    /** Every application, any status. */
    total: number;
    /** Application date between this week's Monday and today, inclusive. */
    appliedThisWeek: number;
    /** Status Applied, Screening, Interview or Offer. */
    active: number;
    /** How many applications are in each status now; every status present, zeros included. */
    byStatus: Record<ApplicationStatus, number>;
    week: Week;
  };
  /** The most recently added applications, newest first. */
  recent: RecentApplication[];
}

const utcDay = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Every figure on the dashboard, from the user's own applications only. */
export async function getDashboard(
  userId: string,
  now: Date,
  timeZone: string,
): Promise<DashboardStats> {
  const week = currentWeek(now, timeZone);
  const [groups, appliedThisWeek, recentRows] = await Promise.all([
    prisma.jobApplication.groupBy({ by: ["status"], where: { userId }, _count: { _all: true } }),
    prisma.jobApplication.count({
      where: { userId, appliedDate: { gte: utcDay(week.start), lte: utcDay(week.end) } },
    }),
    prisma.jobApplication.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: RECENT_LIMIT,
      select: recentSelect,
    }),
  ]);

  const byStatus: Record<ApplicationStatus, number> = {
    SAVED: 0,
    APPLIED: 0,
    SCREENING: 0,
    INTERVIEW: 0,
    OFFER: 0,
    REJECTED: 0,
    WITHDRAWN: 0,
  };
  for (const group of groups) byStatus[group.status] = group._count._all;

  // Total and active come from the same counts as the distribution, so they always agree.
  const counts = Object.values(byStatus);
  return {
    stats: {
      total: counts.reduce((sum, n) => sum + n, 0),
      appliedThisWeek,
      active: ACTIVE_STATUSES.reduce((sum, status) => sum + byStatus[status], 0),
      byStatus,
      week,
    },
    recent: recentRows.map((row) => ({
      ...row,
      appliedDate: row.appliedDate ? isoDate(row.appliedDate) : null,
    })),
  };
}
