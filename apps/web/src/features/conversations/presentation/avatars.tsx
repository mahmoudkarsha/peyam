import {
  UserAvatar,
  type UserAvatarProps,
} from "@newstarters/talk-ui/components/user-avatar";
import { MegaphoneIcon, UsersIcon } from "lucide-react";
import type { Conversation, Person } from "../data/types";
import { contentUrl } from "../data/picture";

type Size = NonNullable<UserAvatarProps["size"]>;

/** Somebody's picture or initials. */
export function PersonAvatar({
  person,
  size,
  isOnline = false,
}: {
  person: Pick<Person, "userId" | "name" | "pictureFileId">;
  size?: Size;
  isOnline?: boolean;
}) {
  return (
    <UserAvatar
      name={person.name}
      seed={person.userId}
      isOnline={isOnline}
      {...(size === undefined ? {} : { size })}
      {...(person.pictureFileId === undefined
        ? {}
        : { image: contentUrl(person.pictureFileId, "SMALL") })}
    />
  );
}

/** The other person's picture for a direct conversation, and a tile for a group or channel. */
export function ConversationAvatar({
  conversation,
  name,
  size = "lg",
  isOnline = false,
}: {
  conversation: Conversation;
  name: string;
  size?: Size;
  isOnline?: boolean;
}) {
  if (conversation.otherMember)
    return (
      <PersonAvatar
        person={conversation.otherMember}
        size={size}
        isOnline={isOnline}
      />
    );
  const { id, pictureFileId } = conversation;
  return (
    <UserAvatar
      name={name}
      seed={id}
      size={size}
      shape="tile"
      icon={
        conversation.type === "CHANNEL" ? (
          <MegaphoneIcon className="size-1/2" />
        ) : (
          <UsersIcon className="size-1/2" />
        )
      }
      {...(pictureFileId === undefined
        ? {}
        : { image: contentUrl(pictureFileId, "SMALL") })}
    />
  );
}
