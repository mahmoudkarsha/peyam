import { keepPreviousData } from "@tanstack/react-query";
import { useListPlatformAuditLogEntries } from "@/shared/http";

export type { PlatformAuditLogEntry } from "@/shared/http";

/** One page of who changed what on the whole platform, the newest first. */
export function useAuditLog({
  action,
  cursor,
}: {
  action?: string | undefined;
  cursor?: string | undefined;
}) {
  return useListPlatformAuditLogEntries(
    {
      limit: 30,
      ...(action === undefined ? {} : { action }),
      ...(cursor === undefined ? {} : { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}
