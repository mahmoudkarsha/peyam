import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { LogOutIcon, Trash2Icon } from "lucide-react";
import { useState, type ReactElement } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { ReadOnlyHint, useIsReadOnly } from "@/features/plan";
import { errorText } from "@/shared/errors/error-text";
import type { Conversation } from "../data/types";
import { useMembershipActions } from "../data/conversation-actions";
import { AddMembers } from "./add-members";
import { GroupHead } from "./group-head";
import { MemberList } from "./member-list";

/** A group or channel: its head, its members, and leaving or deleting it. */
export function GroupInfo({
  conversation,
  me,
  onGone,
}: {
  conversation: Conversation;
  me: string;
  onGone: () => void;
}) {
  const isAdmin = conversation.myRole === "ADMIN";
  const isReadOnly = useIsReadOnly();
  return (
    <>
      <GroupHead conversation={conversation} />
      {isAdmin &&
        (isReadOnly ? (
          <ReadOnlyHint />
        ) : (
          <AddMembers conversationId={conversation.id} />
        ))}
      <MemberList conversation={conversation} me={me} />
      <Exits conversation={conversation} me={me} onGone={onGone} />
    </>
  );
}

function Exits({
  conversation,
  me,
  onGone,
}: {
  conversation: Conversation;
  me: string;
  onGone: () => void;
}) {
  const { t } = useTranslation();
  const isChannel = conversation.type === "CHANNEL";
  const actions = useMembershipActions(conversation.id);
  const navigate = useNavigate();
  const run = async (work: Promise<unknown>) => {
    try {
      await work;
      onGone();
      await navigate("/chats");
    } catch (error) {
      toast.error(errorText(t, error));
      throw error;
    }
  };

  return (
    <div className="grid gap-2">
      <Ask
        label={t(isChannel ? "groups.leaveChannel" : "groups.leave")}
        title={t("groups.leaveTitle")}
        icon={<LogOutIcon aria-hidden className="rtl:rotate-180" />}
        onConfirm={() => run(actions.leave.mutateAsync(me))}
      />
      {conversation.myRole === "ADMIN" && (
        <Ask
          label={t("groups.delete")}
          title={t("groups.deleteTitle")}
          description={t("groups.deleteText")}
          icon={<Trash2Icon aria-hidden />}
          onConfirm={() => run(actions.destroy.mutateAsync())}
        />
      )}
    </div>
  );
}

function Ask({
  label,
  title,
  description,
  icon,
  onConfirm,
}: {
  label: string;
  title: string;
  description?: string;
  icon: ReactElement;
  onConfirm: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="destructive"
        onClick={() => {
          setOpen(true);
        }}
      >
        {icon} {label}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        {...(description === undefined ? {} : { description })}
        confirmLabel={label}
        onConfirm={onConfirm}
      />
    </>
  );
}
