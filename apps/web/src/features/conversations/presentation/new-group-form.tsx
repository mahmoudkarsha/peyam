import { Button } from "@newstarters/talk-ui/primitives/button";
import { Input } from "@newstarters/talk-ui/primitives/input";
import { Label } from "@newstarters/talk-ui/primitives/label";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { errorText } from "@/shared/errors/error-text";
import type { NewConversationType } from "../data/types";
import { useCreateConversation } from "../data/conversation-actions";
import { MemberPicker } from "./member-picker";

/** The name and the members of a new group or channel. */
export function NewGroupForm({
  type,
  onDone,
}: {
  type: NewConversationType;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [members, setMembers] = useState<string[]>([]);
  const create = useCreateConversation();
  const navigate = useNavigate();

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate(
          { type, name: name.trim(), memberUserIds: members },
          {
            onSuccess: (conversation) => {
              onDone();
              void navigate(`/chats/${conversation.id}`);
            },
          },
        );
      }}
    >
      <NameField type={type} name={name} onChange={setName} />
      <MemberPicker selected={members} onChange={setMembers} />
      {create.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorText(t, create.error)}
        </p>
      )}
      <Button type="submit" disabled={create.isPending || name.trim() === ""}>
        {t("groups.create")}
      </Button>
    </form>
  );
}

function NameField({
  type,
  name,
  onChange,
}: {
  type: NewConversationType;
  name: string;
  onChange: (name: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{t("groups.name")}</Label>
      <Input
        id={id}
        required
        maxLength={80}
        value={name}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      {type === "CHANNEL" && (
        <p className="text-sm text-muted-foreground">
          {t("groups.channelHint")}
        </p>
      )}
    </div>
  );
}
