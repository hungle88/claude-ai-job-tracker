import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { ApiError } from "../../api/http";
import { dashboardKeys } from "../dashboard/api";
import { createJob, deleteJob, jobsKeys, updateJob } from "./api";
import type { Job, JobChanges } from "./api";

/** Every list page and the dashboard may now be out of date (counts, order, contents). */
function invalidateLists(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: jobsKeys.lists });
  void queryClient.invalidateQueries({ queryKey: dashboardKeys.all });
}

export function useCreateJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createJob,
    onSuccess: (job) => {
      // The details page opens next: show the saved record without another request.
      queryClient.setQueryData(jobsKeys.detail(job.id), job);
      invalidateLists(queryClient);
    },
  });
}

export function useUpdateJob(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: JobChanges) => updateJob(id, changes),
    onSuccess: (job: Job) => {
      queryClient.setQueryData(jobsKeys.detail(job.id), job);
      invalidateLists(queryClient);
    },
  });
}

export function useDeleteJob(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await deleteJob(id);
      } catch (error) {
        // Already gone (deleted in another tab): the user's goal is met.
        if (error instanceof ApiError && error.status === 404) return;
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: jobsKeys.detail(id), exact: true });
      invalidateLists(queryClient);
    },
  });
}
