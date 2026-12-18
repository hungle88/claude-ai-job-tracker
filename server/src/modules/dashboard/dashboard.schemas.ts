import { z } from "zod";
import { single } from "../../lib/query.js";

/** True for any IANA time zone this runtime knows, such as "Europe/Berlin" or "UTC". */
export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export const dashboardQuerySchema = z.strictObject({
  /** The user's time zone, which decides where "this week" starts. Defaults to UTC. */
  tz: single(
    z
      .string()
      .max(64, "Time zone must be at most 64 characters")
      .refine(isTimeZone, "Unknown time zone")
      .optional(),
  ),
});
