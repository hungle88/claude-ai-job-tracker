// Mirrors the server's enums (server/prisma/schema.prisma).
export const APPLICATION_STATUSES = [
  "SAVED",
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "WITHDRAWN",
] as const;
export const WORK_ARRANGEMENTS = ["ONSITE", "HYBRID", "REMOTE"] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type WorkArrangement = (typeof WORK_ARRANGEMENTS)[number];
