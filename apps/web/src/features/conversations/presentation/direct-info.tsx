import { Button } from "@newstarters/talk-ui/primitives/button";
import { UserRoundPlusIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ReadOnlyHint, useIsReadOnly } from "@/features/plan";
import type { Conversation, MemberProfile } from "../data/types";
import { useContactActions, useContacts } from "../data/contacts";
import { usePresences, useProfile } from "../data/member-queries";
import { PersonAvatar } from "./avatars";
import { usePresenceLabel } from "./use-labels";
import { useSayError } from "./use-say-error";

/** The other person of a direct conversation. */
export function DirectInfo({ conversation }: { conversation: Conversation }) {
  const other = conversation.otherMember;
  const profile = useProfile(other?.userId);
  const presences = usePresences(other ? [other.userId] : []);
  const presence = usePresenceLabel();
  if (!other) return null;
  const now = presences.data?.get(other.userId);
  return (
    <div className="grid justify-items-center gap-1 text-center">
      <PersonAvatar person={other} size="lg" isOnline={now?.online ?? false} />
      <h3 className="font-semibold">
        <bdi>{other.name}</bdi>
      </h3>
      {other.handle !== undefined && (
        <bdi dir="ltr" className="text-muted-foreground">
          @{other.handle}
        </bdi>
      )}
      <p className="text-muted-foreground">{presence(now)}</p>
      {profile.data?.bio !== undefined && (
        <p dir="auto" className="break-words whitespace-pre-wrap">
          {profile.data.bio}
        </p>
      )}
      {profile.data && <KeepContact profile={profile.data} />}
    </div>
  );
}

function KeepContact({ profile }: { profile: MemberProfile }) {
  const { t } = useTranslation();
  const contacts = useContacts();
  const { keep } = useContactActions(useSayError());
  const isReadOnly = useIsReadOnly();
  if (contacts.data?.some(({ userId }) => userId === profile.userId))
    return null;
  if (isReadOnly) return <ReadOnlyHint />;
  const { userId, name, handle, pictureFileId } = profile;
  return (
    <Button
      variant="outline"
      onClick={() => {
        keep.mutate(
          {
            userId,
            name,
            ...(handle === undefined ? {} : { handle }),
            ...(pictureFileId === undefined ? {} : { pictureFileId }),
          },
          { onSuccess: () => toast.success(t("contacts.added", { name })) },
        );
      }}
    >
      <UserRoundPlusIcon aria-hidden /> {t("contacts.add")}
    </Button>
  );
}
