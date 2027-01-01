import { useQueryClient } from "@tanstack/react-query";
import {
  getGetRecordingNoticeQueryKey,
  useConfirmRecordingNotice,
  useGetRecordingNotice,
  useLeaveOrganization,
} from "@/shared/http";

export type { RecordingNotice } from "@/shared/http";

/**
 * Whether the user has to be told that calls are recorded, or no longer are. Asked again when the tab is looked at, and every
 * few minutes, so that somebody who leaves the app open hears of it.
 */
export function useNotice() {
  return useGetRecordingNotice({
    query: {
      refetchOnWindowFocus: "always",
      refetchInterval: 5 * 60_000,
    },
  });
}

/** Says that the notice was read. */
export function useConfirmNotice() {
  const queries = useQueryClient();
  return useConfirmRecordingNotice({
    mutation: {
      onSuccess: (notice) => {
        queries.setQueryData(getGetRecordingNoticeQueryKey(), notice);
      },
    },
  });
}

/** Leaves the organization that the user works in. */
export function useLeave() {
  return useLeaveOrganization();
}
