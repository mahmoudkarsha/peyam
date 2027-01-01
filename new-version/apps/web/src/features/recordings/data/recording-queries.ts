import {
  keepPreviousData,
  useQueries,
  useQueryClient,
} from "@tanstack/react-query";
import { reportIfUnexpected } from "@/shared/errors/report-if-unexpected";
import {
  createRecordingLink,
  getGetRecordingQueryOptions,
  getListRecordingsQueryKey,
  useDeleteRecording,
  useListMembers,
  useListRecordingAccesses,
  useListRecordings,
} from "@/shared/http";
import { periodOf } from "../domain/period";
import type { RecordingLink } from "../domain/link";

import type { Recording } from "@/shared/http";

export type {
  Recording,
  RecordingAccess,
  RecordingStatus,
} from "@/shared/http";

type Given = string | undefined;

/** What the address of the list says. */
export interface RecordingFilter {
  from: Given;
  to: Given;
  status: "RECORDING" | "READY" | "FAILED" | undefined;
  userId: Given;
  conversationId: Given;
  cursor: Given;
}

const PAGE = 20;
const LOOK_AGAIN_MS = 15_000;

/** One page of the recordings, the newest first. While a call is being recorded, it looks again by itself. */
export function useRecordings(filter: RecordingFilter) {
  const { from, to, status, userId, conversationId, cursor } = filter;
  return useListRecordings(
    {
      limit: PAGE,
      ...periodOf(from, to),
      ...(status && { status }),
      ...(userId !== undefined && { userId }),
      ...(conversationId !== undefined && { conversationId }),
      ...(cursor !== undefined && { cursor }),
    },
    {
      query: {
        placeholderData: keepPreviousData,
        refetchInterval: ({ state }) =>
          state.data?.items.some((one) => one.status === "RECORDING")
            ? LOOK_AGAIN_MS
            : false,
      },
    },
  );
}

/** Deletes a recording for good. */
export function useDelete() {
  const queries = useQueryClient();
  return useDeleteRecording({
    mutation: {
      onSettled: () =>
        queries.invalidateQueries({ queryKey: getListRecordingsQueryKey() }),
    },
  });
}

/**
 * The recordings with these IDs, as far as they are still there: a deleted one is not in the map. Asking for one writes
 * nothing down; only a link does.
 */
export function useRecordingsById(
  ids: readonly string[],
): ReadonlyMap<string, Recording> {
  return useQueries({
    queries: [...new Set(ids)].map((id) => getGetRecordingQueryOptions(id)),
    combine: (answers) =>
      new Map(answers.flatMap(({ data }) => (data ? [[data.id, data]] : []))),
  });
}

/** Who played, downloaded or deleted recordings, the newest first. */
export function useAccesses(filter: { recordingId: Given; cursor: Given }) {
  const { recordingId, cursor } = filter;
  return useListRecordingAccesses(
    {
      limit: PAGE,
      ...(recordingId !== undefined && { recordingId }),
      ...(cursor !== undefined && { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}

/**
 * Asks for a link, which the API writes down with the name of the user. Not through the cache of queries or mutations: a link
 * is never kept.
 *
 * @throws ApiError
 */
export async function askForLink(
  recordingId: string,
  use: "PLAY" | "DOWNLOAD",
): Promise<RecordingLink> {
  try {
    return await createRecordingLink(recordingId, { use });
  } catch (error) {
    reportIfUnexpected(error);
    throw error;
  }
}

/** Members whose name has this in it, for the filter. */
export function useFoundMembers(search: string) {
  return useListMembers(
    { limit: 10, ...(search !== "" && { query: search }) },
    { query: { placeholderData: keepPreviousData } },
  );
}
