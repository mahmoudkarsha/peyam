import { useGetMyMemberProfile } from "@/shared/http";
import { useUser } from "./user-queries";

export type { MemberProfile } from "@/shared/http";

/** What colleagues see of the user in the organization that they work in: handle, bio and picture. */
export function useOwnProfile() {
  const { data: user } = useUser();
  return useGetMyMemberProfile({
    query: { enabled: user?.activeOrganization !== undefined },
  });
}
