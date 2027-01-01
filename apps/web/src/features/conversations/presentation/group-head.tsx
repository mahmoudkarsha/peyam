import { Button } from "@newstarters/talk-ui/primitives/button";
import { Input } from "@newstarters/talk-ui/primitives/input";
import { CameraIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useIsReadOnly } from "@/features/plan";
import { errorText } from "@/shared/errors/error-text";
import type { Conversation } from "../data/types";
import { useChangeConversation } from "../data/conversation-actions";
import { ConversationAvatar } from "./avatars";
import { useTitle } from "./use-labels";

/** The largest picture of a group (contract: `CONVERSATION_PICTURE`). */
const MAX_PICTURE_BYTES = 5 * 1024 * 1024;

/** The picture, the name and the number of members; admins change the first two. */
export function GroupHead({ conversation }: { conversation: Conversation }) {
  const { t } = useTranslation();
  const title = useTitle()(conversation);
  const change = useChangeConversation(conversation.id);
  const isReadOnly = useIsReadOnly();
  const isAdmin = conversation.myRole === "ADMIN" && !isReadOnly;
  const [tooLarge, setTooLarge] = useState(false);
  return (
    <div className="grid justify-items-center gap-2 text-center">
      <ConversationAvatar conversation={conversation} name={title} />
      {isAdmin && (
        <PictureButton
          isBusy={change.isPending}
          onPick={(picture) => {
            setTooLarge(picture.size > MAX_PICTURE_BYTES);
            if (picture.size <= MAX_PICTURE_BYTES) change.mutate({ picture });
          }}
        />
      )}
      {isAdmin ? (
        <NameForm
          key={conversation.name}
          name={conversation.name ?? ""}
          onSave={(name) => {
            change.mutate({ name });
          }}
        />
      ) : (
        <h3 className="font-semibold">
          <bdi>{title}</bdi>
        </h3>
      )}
      <p className="text-muted-foreground">
        {t(
          conversation.type === "CHANNEL"
            ? "chats.subscribers"
            : "chats.members",
          { count: conversation.memberCount },
        )}
      </p>
      {(tooLarge || change.error) && (
        <p role="alert" className="text-destructive">
          {tooLarge ? t("groups.pictureTooLarge") : errorText(t, change.error)}
        </p>
      )}
    </div>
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
        <CameraIcon aria-hidden /> {t("groups.changePicture")}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        data-testid="group-picture"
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

function NameForm({
  name,
  onSave,
}: {
  name: string;
  onSave: (name: string) => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(name);
  const changed = value.trim() !== "" && value.trim() !== name;
  return (
    <form
      className="flex w-full gap-1"
      onSubmit={(event) => {
        event.preventDefault();
        if (changed) onSave(value.trim());
      }}
    >
      <Input
        aria-label={t("groups.name")}
        value={value}
        maxLength={80}
        onChange={(event) => {
          setValue(event.target.value);
        }}
      />
      <Button type="submit" variant="secondary" disabled={!changed}>
        {t("groups.save")}
      </Button>
    </form>
  );
}
