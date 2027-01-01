import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import {
  getListPlatformUsersQueryKey,
  useBanPlatformUser,
  useListPlatformUsers,
  useSignOutPlatformUser,
  useUnbanPlatformUser,
} from "@/shared/http";

export type { PlatformUser } from "@/shared/http";

/** One page of all accounts, the newest first. */
export function useUsers({
  search,
  cursor,
}: {
  search?: string | undefined;
  cursor?: string | undefined;
}) {
  return useListPlatformUsers(
    {
      limit: 20,
      ...(search === undefined ? {} : { search }),
      ...(cursor === undefined ? {} : { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}

function useReload() {
  const queries = useQueryClient();
  return {
    mutation: {
      onSettled: () =>
        queries.invalidateQueries({ queryKey: getListPlatformUsersQueryKey() }),
    },
  };
}

/** Blocks an account and ends its logins. */
export const useBlock = () => useBanPlatformUser(useReload());
/** Lifts a block. */
export const useAllow = () => useUnbanPlatformUser(useReload());
/** Ends every login of an account. */
export const useSignOutUser = () => useSignOutPlatformUser();
