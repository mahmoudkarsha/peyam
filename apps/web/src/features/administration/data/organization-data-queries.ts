import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  apiUrl,
  getExportOrganizationUrl,
  getGetOrganizationSettingsQueryKey,
  getGetRecordingNoticeQueryKey,
  useDeleteOrganization,
  useGetOrganizationOverview,
  useGetOrganizationSettings,
  useListAuditLogEntries,
  useUpdateOrganizationSettings,
} from "@/shared/http";

export type {
  AuditLogEntry,
  OrganizationOverview,
  OrganizationSettings,
} from "@/shared/http";

/** The numbers of the organization. */
export const useOverview = () => useGetOrganizationOverview();
/** What is decided for everybody. */
export const useSettings = () => useGetOrganizationSettings();

/** Changes settings. Only owners may. */
export function useSaveSettings() {
  const queries = useQueryClient();
  return useUpdateOrganizationSettings({
    mutation: {
      onSuccess: (settings) => {
        queries.setQueryData(getGetOrganizationSettingsQueryKey(), settings);
        // Switching recording on or off gives everybody something to confirm, also whoever switched it.
        return queries.invalidateQueries({
          queryKey: getGetRecordingNoticeQueryKey(),
        });
      },
    },
  });
}

/** Deletes the organization that the user works in. Only owners may. */
export const useDelete = () => useDeleteOrganization();

/** One page of who changed what, the newest first. */
export function useAuditLog({
  action,
  cursor,
}: {
  action?: string | undefined;
  cursor?: string | undefined;
}) {
  return useListAuditLogEntries(
    {
      limit: 20,
      ...(action === undefined ? {} : { action }),
      ...(cursor === undefined ? {} : { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}

/** Where the file with all data of the organization is downloaded. The browser saves it while it arrives. */
export const exportAddress = () =>
  new URL(getExportOrganizationUrl(), apiUrl()).toString();
