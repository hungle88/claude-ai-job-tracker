import type { BadgeTone } from "../../components/ui/Badge";
import type { ApplicationStatus, Job, WorkArrangement } from "./api";

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  SAVED: "Saved",
  APPLIED: "Applied",
  SCREENING: "Screening",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

/** Colour only reinforces the label: neutral = not active, blue = in progress, amber = interview. */
export const STATUS_TONES: Record<ApplicationStatus, BadgeTone> = {
  SAVED: "neutral",
  APPLIED: "info",
  SCREENING: "info",
  INTERVIEW: "warning",
  OFFER: "success",
  REJECTED: "danger",
  WITHDRAWN: "neutral",
};

export const WORK_ARRANGEMENT_LABELS: Record<WorkArrangement, string> = {
  ONSITE: "On-site",
  HYBRID: "Hybrid",
  REMOTE: "Remote",
};

// Fixed locale: the interface is in English. UTC: a calendar date must not shift by time zone.
const dateFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

/** "2026-11-01" → "Nov 1, 2026". */
export function formatCalendarDate(isoDate: string): string {
  return dateFormat.format(new Date(`${isoDate}T00:00:00Z`));
}

const timestampFormat = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

/** A moment (createdAt, updatedAt), in the user's own time zone. */
export function formatTimestamp(iso: string): string {
  return timestampFormat.format(new Date(iso));
}

function formatMoney(amount: number, currency: string | null): string {
  if (!currency) return new Intl.NumberFormat("en-US").format(amount);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

/** "$120,000 – $150,000", "From $90,000", "Up to €70,000", or null when there's no salary. */
export function formatSalary(
  job: Pick<Job, "salaryMin" | "salaryMax" | "salaryCurrency">,
): string | null {
  const { salaryMin: min, salaryMax: max, salaryCurrency: currency } = job;
  if (min !== null && max !== null) {
    return min === max
      ? formatMoney(min, currency)
      : `${formatMoney(min, currency)} – ${formatMoney(max, currency)}`;
  }
  if (min !== null) return `From ${formatMoney(min, currency)}`;
  if (max !== null) return `Up to ${formatMoney(max, currency)}`;
  return null;
}
