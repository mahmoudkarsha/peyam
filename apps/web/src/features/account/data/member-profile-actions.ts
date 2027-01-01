import { useMutation, useQueryClient } from "@tanstack/react-query";
import { forgetShownPeople } from "@/features/conversations";
import {
  createFile,
  getGetMyMemberProfileQueryKey,
  getListMembersQueryKey,
  updateMyMemberProfile,
} from "@/shared/http";

/** A new bio, a new picture, or no picture any more. */
export type ProfileChange = { bio: string } | { picture: File | null };

async function change(wanted: ProfileChange) {
  if ("bio" in wanted) return updateMyMemberProfile(wanted);
  if (wanted.picture === null)
    return updateMyMemberProfile({ pictureFileId: null });
  const { id: pictureFileId } = await createFile({
    purpose: "MEMBER_PICTURE",
    file: wanted.picture,
  });
  return updateMyMemberProfile({ pictureFileId });
}

/** Changes what colleagues see. The old picture is deleted, so whatever showed it is loaded again. */
export function useChangeOwnProfile() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: async (profile) => {
      queries.setQueryData(getGetMyMemberProfileQueryKey(), profile);
      await Promise.all([
        forgetShownPeople(queries),
        queries.invalidateQueries({ queryKey: getListMembersQueryKey() }),
      ]);
    },
  });
}
