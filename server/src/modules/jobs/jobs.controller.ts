import type { Request, Response } from "express";
import { AppError } from "../../lib/errors.js";
import { authUser } from "../../middleware/requireAuth.js";
import {
  createJobSchema,
  jobIdSchema,
  listJobsQuerySchema,
  updateJobSchema,
} from "./jobs.schemas.js";
import * as jobsService from "./jobs.service.js";

/** A malformed id can't belong to the user, so it gets the same 404 as any other unknown id. */
function jobId(req: Request): string {
  const parsed = jobIdSchema.safeParse(req.params.id);
  if (!parsed.success) throw new AppError(404, "NOT_FOUND", "Job application not found");
  return parsed.data;
}

export async function list(req: Request, res: Response): Promise<void> {
  const query = listJobsQuerySchema.parse(req.query);
  res.json(await jobsService.listJobs(authUser(res).id, query));
}

export async function get(req: Request, res: Response): Promise<void> {
  const job = await jobsService.getJob(authUser(res).id, jobId(req));
  res.json({ job });
}

export async function create(req: Request, res: Response): Promise<void> {
  const input = createJobSchema.parse(req.body);
  const job = await jobsService.createJob(authUser(res).id, input);
  res.status(201).location(`/api/jobs/${job.id}`).json({ job });
}

export async function update(req: Request, res: Response): Promise<void> {
  const id = jobId(req);
  const input = updateJobSchema.parse(req.body);
  const job = await jobsService.updateJob(authUser(res).id, id, input);
  res.json({ job });
}

export async function remove(req: Request, res: Response): Promise<void> {
  await jobsService.deleteJob(authUser(res).id, jobId(req));
  res.status(204).end();
}
