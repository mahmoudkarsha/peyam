import { UserAvatar } from "@newstarters/talk-ui/components/user-avatar";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { CameraIcon, Trash2Icon } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { MemberProfile } from "@/features/authentication";
import { useIsReadOnly } from "@/features/plan";
import { errorText } from "@/shared/errors/error-text";
import { contentUrl } from "@/shared/media/content-url";
import { useChangeOwnProfile } from "../data/member-profile-actions";

/** The largest picture of a person (contract: `MEMBER_PICTURE`). */
const MAX_PICTURE_BYTES = 5 * 1024 * 1024;

/** The own picture, which can be set and removed. While the organization is read-only, only removed. */
export function OwnPicture({ profile }: { profile: MemberProfile }) {
  const { t } = useTranslation();
  const change = useChangeOwnProfile();
  const isReadOnly = useIsReadOnly();
  const [tooLarge, setTooLarge] = useState(false);
  const { pictureFileId } = profile;
  const pick = (picture: File) => {
    setTooLarge(picture.size > MAX_PICTURE_BYTES);
    if (picture.size <= MAX_PICTURE_BYTES) change.mutate({ picture });
  };
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar profile={profile} />
        {!isReadOnly && (
          <PictureButton isBusy={change.isPending} onPick={pick} />
        )}
        {pictureFileId !== undefined && (
          <Button
            variant="ghost"
            size="sm"
            disabled={change.isPending}
            onClick={() => {
              setTooLarge(false);
              change.mutate({ picture: null });
            }}
          >
            <Trash2Icon aria-hidden /> {t("account.removePicture")}
          </Button>
        )}
      </div>
      {isReadOnly && (
        <p className="text-sm text-muted-foreground">
          {t("account.pictureReadOnly")}
        </p>
      )}
      {(tooLarge || change.error) && (
        <p role="alert" className="text-destructive">
          {tooLarge ? t("groups.pictureTooLarge") : errorText(t, change.error)}
        </p>
      )}
    </div>
  );
}

function Avatar({ profile }: { profile: MemberProfile }) {
  const { name, userId, pictureFileId } = profile;
  return (
    <UserAvatar
      name={name}
      seed={userId}
      size="lg"
      image={
        pictureFileId === undefined
          ? undefined
          : contentUrl(pictureFileId, "SMALL")
      }
    />
  );
}

function PictureButton({
  isBusy,
  onPick,
}: {
  isBusy: boolean;
  onPick: (file: File) => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        disabled={isBusy}
        onClick={() => input.current?.click()}
      >
        <CameraIcon aria-hidden /> {t("account.changePicture")}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        data-testid="own-picture"
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
          event.target.value = "";
        }}
      />
    </>
  );
}
