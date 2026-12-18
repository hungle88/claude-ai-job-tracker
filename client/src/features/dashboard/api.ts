import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "../../api/http";
import { APPLICATION_STATUSES } from "../applications/enums";

const count = z.number().int().nonnegative();
const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const dashboardSchema = z.object({
  stats: z.object({
    total: count,
    appliedThisWeek: count,
    active: count,
    // An enum-keyed record requires every status, so a missing one is an invalid response.
    byStatus: z.record(z.enum(APPLICATION_STATUSES), count),
    week: z.object({ start: calendarDate, end: calendarDate, timeZone: z.string() }),
  }),
  recent: z.array(
    z.object({
      id: z.string(),
      company: z.string(),
      jobTitle: z.string(),
      status: z.enum(APPLICATION_STATUSES),
      appliedDate: calendarDate.nullable(),
      createdAt: z.string(),
    }),
  ),
});

export type Dashboard = z.infer<typeof dashboardSchema>;
export type RecentApplication = Dashboard["recent"][number];

export const dashboardKeys = {
  all: ["dashboard"] as const,
  stats: (timeZone: string) => ["dashboard", "stats", timeZone] as const,
};

/** The browser's IANA time zone, which decides where "this week" starts. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** Every figure is calculated by the server from the user's own applications. */
export function dashboardQuery(timeZone: string) {
  return queryOptions({
    queryKey: dashboardKeys.stats(timeZone),
    queryFn: ({ signal }) =>
      apiRequest(`/dashboard/stats?tz=${encodeURIComponent(timeZone)}`, {
        schema: dashboardSchema,
        signal,
      }),
  });
}
