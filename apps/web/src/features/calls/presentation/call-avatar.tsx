import {
  UserAvatar,
  type UserAvatarProps,
} from "@newstarters/talk-ui/components/user-avatar";
import { UsersIcon } from "lucide-react";
import { avatarUrl } from "../data/picture";
import type { CallPerson, CallTarget } from "../domain/call";

type Size = NonNullable<UserAvatarProps["size"]>;

/** Somebody's picture or initials. */
export function CallPersonAvatar({
  person,
  size = "lg",
}: {
  person: CallPerson;
  size?: Size;
}) {
  return (
    <UserAvatar
      name={person.name}
      seed={person.userId}
      size={size}
      image={avatarUrl(person.pictureFileId)}
    />
  );
}

/** The other person of a call between two, or the tile of a group. */
export function CallTargetAvatar({ target }: { target: CallTarget }) {
  if (target.other) return <CallPersonAvatar person={target.other} />;
  return (
    <UserAvatar
      name={target.title}
      seed={target.conversationId}
      size="lg"
      shape="tile"
      icon={<UsersIcon className="size-1/2" />}
    />
  );
}
