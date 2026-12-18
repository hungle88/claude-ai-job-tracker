import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import {
  salaryErrors,
  type CreateJobInput,
  type ListJobsQuery,
  type SalaryFields,
  type UpdateJobInput,
} from "./jobs.schemas.js";

/** Every column except userId, which is never returned. */
const jobSelect = {
  id: true,
  company: true,
  jobTitle: true,
  location: true,
  workArrangement: true,
  salaryMin: true,
  salaryMax: true,
  salaryCurrency: true,
  jobUrl: true,
  jobDescription: true,
  status: true,
  appliedDate: true,
  recruiterName: true,
  recruiterEmail: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.JobApplicationSelect;

type JobRow = Prisma.JobApplicationGetPayload<{ select: typeof jobSelect }>;

/** API shape: appliedDate is a calendar date ("YYYY-MM-DD"), not a timestamp. */
export type Job = Omit<JobRow, "appliedDate"> & { appliedDate: string | null };

function toJob(row: JobRow): Job {
  return {
    ...row,
    appliedDate: row.appliedDate ? row.appliedDate.toISOString().slice(0, 10) : null,
  };
}

function toDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined || value === null) return value;
  return new Date(`${value}T00:00:00.000Z`);
}

const notFound = () => new AppError(404, "NOT_FOUND", "Job application not found");

function assertValidSalary(values: SalaryFields): void {
  const fieldErrors = salaryErrors(values);
  if (fieldErrors) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid request", { formErrors: [], fieldErrors });
  }
}

export interface JobPage {
  data: Job[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
}

/**
 * Prisma passes `contains` to ILIKE without escaping, so `%` and `_` in a search would act as
 * wildcards. Escape them, and the escape character itself, to search for the literal text.
 */
export function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/** Every condition starts with userId, so a query can never reach another user's rows. */
export function buildListWhere(
  userId: string,
  query: ListJobsQuery,
): Prisma.JobApplicationWhereInput {
  const term = query.q === undefined ? undefined : escapeLike(query.q);
  return {
    userId,
    ...(term && {
      OR: [
        { company: { contains: term, mode: "insensitive" } },
        { jobTitle: { contains: term, mode: "insensitive" } },
      ],
    }),
    ...(query.status && { status: { in: query.status } }),
    ...(query.workArrangement && { workArrangement: { in: query.workArrangement } }),
  };
}

/** Sort field first, then id in the same direction, so pages never overlap or skip rows. */
export function buildListOrderBy(
  query: ListJobsQuery,
): Prisma.JobApplicationOrderByWithRelationInput[] {
  const order = query.sortOrder;
  const primary: Prisma.JobApplicationOrderByWithRelationInput =
    query.sortBy === "appliedDate"
      ? { appliedDate: { sort: order, nulls: "last" } } // jobs without a date go last either way
      : { [query.sortBy]: order };
  return [primary, { id: order }];
}

export async function listJobs(userId: string, query: ListJobsQuery): Promise<JobPage> {
  const where = buildListWhere(userId, query);
  const [total, rows] = await prisma.$transaction([
    prisma.jobApplication.count({ where }),
    prisma.jobApplication.findMany({
      where,
      select: jobSelect,
      orderBy: buildListOrderBy(query),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  return {
    data: rows.map(toJob),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

export async function getJob(userId: string, id: string): Promise<Job> {
  const row = await prisma.jobApplication.findFirst({ where: { id, userId }, select: jobSelect });
  if (!row) throw notFound();
  return toJob(row);
}

export async function createJob(userId: string, input: CreateJobInput): Promise<Job> {
  assertValidSalary({
    salaryMin: input.salaryMin ?? null,
    salaryMax: input.salaryMax ?? null,
    salaryCurrency: input.salaryCurrency ?? null,
  });
  const row = await prisma.jobApplication.create({
    data: { ...input, appliedDate: toDate(input.appliedDate), userId },
    select: jobSelect,
  });
  return toJob(row);
}

export async function updateJob(userId: string, id: string, input: UpdateJobInput): Promise<Job> {
  const current = await prisma.jobApplication.findFirst({
    where: { id, userId },
    select: { salaryMin: true, salaryMax: true, salaryCurrency: true },
  });
  if (!current) throw notFound();

  assertValidSalary({
    salaryMin: input.salaryMin === undefined ? current.salaryMin : input.salaryMin,
    salaryMax: input.salaryMax === undefined ? current.salaryMax : input.salaryMax,
    salaryCurrency:
      input.salaryCurrency === undefined ? current.salaryCurrency : input.salaryCurrency,
  });

  // The ownership filter is repeated on the write: if the row was deleted (or never ours),
  // Prisma throws P2025, which the error handler turns into 404.
  const row = await prisma.jobApplication.update({
    where: { id, userId },
    data: { ...input, appliedDate: toDate(input.appliedDate) },
    select: jobSelect,
  });
  return toJob(row);
}

export async function deleteJob(userId: string, id: string): Promise<void> {
  const { count } = await prisma.jobApplication.deleteMany({ where: { id, userId } });
  if (count === 0) throw notFound();
}
