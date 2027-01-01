import { roleFromDatabase } from "../../../../../shared/member-role.js";
import type { MemberProfile } from "../../../application/ports/profile.repository.js";

/** What every member sees of another one: `m` is the membership, `u` the account and `p` the profile, which can be missing. */
export const PROFILE_COLUMNS =
  "m.user_id, u.name, m.role, p.handle, p.bio, p.picture_file_id";

/** {@link PROFILE_COLUMNS} as they arrive. */
export interface ProfileRow {
  readonly user_id: string;
  readonly name: string;
  readonly role: string;
  readonly handle: string | null;
  readonly bio: string | null;
  readonly picture_file_id: string | null;
}

/** What is missing in the database is missing here too, and not `null`. */
export function toProfile(row: ProfileRow): MemberProfile {
  const { user_id, role, handle, bio, name, picture_file_id } = row;
  return {
    userId: user_id,
    name,
    role: roleFromDatabase(role),
    ...(handle === null ? {} : { handle }),
    ...(bio === null ? {} : { bio }),
    ...(picture_file_id === null ? {} : { pictureFileId: picture_file_id }),
  };
}
