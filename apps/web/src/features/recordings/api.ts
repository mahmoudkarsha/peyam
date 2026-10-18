import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { RecordingAccessDto, RecordingsPage } from '@messenger/shared';
import { api } from '@/lib/api';

/** Who is looking: the org owner (/admin) or the platform admin for one org (/platform). */
export type RecordingsScope = { kind: 'owner' } | { kind: 'platform'; orgId: string };

/**
 * Every recordings endpoint in one place (paths relative to /api for `api()`).
 *   owner:    /org/recordings, /org/recordings/:callId/file, /org/recordings/access-log
 *   platform: /platform/orgs/:orgId/recordings, …/:callId/file, …/access-log
 */
export function recordingPaths(scope: RecordingsScope) {
  const base = scope.kind === 'owner' ? '/org/recordings' : `/platform/orgs/${encodeURIComponent(scope.orgId)}/recordings`;
  const one = (callId: string) => `${base}/${encodeURIComponent(callId)}`;
  return {
    list: base,
    access: `${base}/access-log`,
    remove: one,
    /** Absolute URL for <video src> (streamed with Range support). Each play is audited. */
    playUrl: (callId: string) => `/api${one(callId)}/file`,
    /** Same file as an attachment; `download=1` lets the server audit it as a download. */
    downloadUrl: (callId: string) => `/api${one(callId)}/file?download=1`,
  };
}

const scopeKey = (scope: RecordingsScope) => (scope.kind === 'owner' ? 'owner' : `platform:${scope.orgId}`);

export interface RecordingFilters {
  /** yyyy-mm-dd from a date input */
  from?: string;
  to?: string;
  conversationId?: string;
  userId?: string;
}

export const recordingKeys = {
  all: (scope: RecordingsScope) => ['recordings', scopeKey(scope)] as const,
  list: (scope: RecordingsScope, f: RecordingFilters) => ['recordings', scopeKey(scope), 'list', f] as const,
  access: (scope: RecordingsScope) => ['recordings', scopeKey(scope), 'access'] as const,
};

/** Date-input day to the ISO bounds the API expects (local day start / end). */
function dayBound(day: string | undefined, end: boolean): string | undefined {
  if (!day) return undefined;
  const d = new Date(`${day}T${end ? '23:59:59.999' : '00:00:00'}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function useRecordings(scope: RecordingsScope, f: RecordingFilters) {
  return useInfiniteQuery({
    queryKey: recordingKeys.list(scope, f),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      api<RecordingsPage>(recordingPaths(scope).list, {
        query: {
          from: dayBound(f.from, false),
          to: dayBound(f.to, true),
          conversationId: f.conversationId || undefined,
          userId: f.userId || undefined,
          before: pageParam ?? undefined,
          limit: 30,
        },
      }),
    getNextPageParam: (last) => last.nextBefore,
  });
}

export function useRecordingAccess(scope: RecordingsScope) {
  return useQuery({
    queryKey: recordingKeys.access(scope),
    queryFn: () => api<RecordingAccessDto[]>(recordingPaths(scope).access),
  });
}

export function deleteRecording(scope: RecordingsScope, callId: string) {
  return api<void>(recordingPaths(scope).remove(callId), { method: 'DELETE' });
}
