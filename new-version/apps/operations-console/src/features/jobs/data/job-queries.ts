import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  getListFailedJobsQueryKey,
  getListJobQueuesQueryKey,
  useListFailedJobs,
  useListJobQueues,
  useRetryFailedJob,
} from "@/shared/http";

export type { FailedJob, JobQueue } from "@/shared/http";

/** The queues that have failed jobs. */
export const useQueues = () => useListJobQueues();

/** One page of the failed jobs of a queue. */
export function useFailedJobs(queue: string, cursor: string | undefined) {
  return useListFailedJobs(
    { queue, limit: 20, ...(cursor === undefined ? {} : { cursor }) },
    { query: { placeholderData: keepPreviousData } },
  );
}

/** Puts a failed job back into its queue. */
export function useRetry() {
  const queries = useQueryClient();
  return useRetryFailedJob({
    mutation: {
      onSettled: () =>
        Promise.all(
          [getListJobQueuesQueryKey(), getListFailedJobsQueryKey()].map(
            (queryKey) => queries.invalidateQueries({ queryKey }),
          ),
        ),
    },
  });
}
