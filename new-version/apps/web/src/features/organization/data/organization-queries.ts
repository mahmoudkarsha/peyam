import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import {
  getGetRecordingNoticeQueryKey,
  useConfirmRecordingNotice,
  useGetRecordingNotice,
  useLeaveOrganization,
} from "@/shared/http";
import { onLiveEvent } from "@/shared/live/live";

export type { RecordingNotice } from "@/shared/http";

/**
 * Whether the user has to be told that calls are recorded, or no longer are. The live connection says so at once. Also
 * asked again when the tab is looked at, and every few minutes, for who has no connection.
 */
export function useNotice() {
  const queries = useQueryClient();
  useEffect(
    () =>
      onLiveEvent((event) => {
        if (event.type === "RECORDING_NOTICE_CHANGED")
          queries.setQueryData(
            getGetRecordingNoticeQueryKey(),
            event.body.notice,
          );
        else if (event.type === "READY")
          void queries.invalidateQueries({
            queryKey: getGetRecordingNoticeQueryKey(),
          });
      }),
    [queries],
  );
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
