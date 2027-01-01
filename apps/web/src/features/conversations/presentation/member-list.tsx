import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { Badge } from "@newstarters/talk-ui/primitives/badge";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import { EllipsisIcon, ShieldCheckIcon, UserMinusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useIsReadOnly } from "@/features/plan";
import { errorText } from "@/shared/errors/error-text";
import type { Conversation, ConversationMember } from "../data/types";
import { useMembershipActions } from "../data/conversation-actions";
import { useMembers, usePresences } from "../data/member-queries";
import { PersonAvatar } from "./avatars";

/** The members with their roles. Admins promote, demote and remove. */
export function MemberList({
  conversation,
  me,
}: {
  conversation: Conversation;
  me: string;
}) {
  const { t } = useTranslation();
  const members = useMembers(conversation.id);
  const people = (members.data?.pages ?? []).flatMap((page) => page.items);
  const presences = usePresences(people.map(({ userId }) => userId));

  if (members.isPending) return <LoadingView />;
  if (members.isError)
    return (
      <LoadError error={members.error} onRetry={() => void members.refetch()} />
    );
  return (
    <section className="grid gap-1">
      <h3 className="font-medium">{t("groups.members")}</h3>
      <ul>
        {people.map((member) => (
          <MemberRow
            key={member.userId}
            conversation={conversation}
            member={member}
            isMe={member.userId === me}
            isOnline={presences.data?.get(member.userId)?.online ?? false}
          />
        ))}
      </ul>
      {members.hasNextPage && (
        <Button variant="ghost" onClick={() => void members.fetchNextPage()}>
          {t("groups.showMore")}
        </Button>
      )}
    </section>
  );
}

function MemberRow({
  conversation,
  member,
  isMe,
  isOnline,
}: {
  conversation: Conversation;
  member: ConversationMember;
  isMe: boolean;
  isOnline: boolean;
}) {
  const { t } = useTranslation();
  return (
    <li className="flex items-center gap-3 py-1 [content-visibility:auto]">
      <PersonAvatar person={member} isOnline={isOnline} />
      <span className="grid grid-cols-1 min-w-0 flex-1">
        <span className="truncate">
          <bdi>{member.name}</bdi> {isMe && <span>({t("chats.you")})</span>}
        </span>
        {member.handle !== undefined && (
          <bdi dir="ltr" className="truncate text-xs text-muted-foreground">
            @{member.handle}
          </bdi>
        )}
      </span>
      {member.role === "ADMIN" && (
        <Badge variant="secondary">{t("groups.admin")}</Badge>
      )}
      {conversation.myRole === "ADMIN" && !isMe && (
        <MemberMenu conversationId={conversation.id} member={member} />
      )}
    </li>
  );
}

function MemberMenu({
  conversationId,
  member,
}: {
  conversationId: string;
  member: ConversationMember;
}) {
  const { t } = useTranslation();
  const { setRole, remove } = useMembershipActions(conversationId);
  const isReadOnly = useIsReadOnly();
  const [removing, setRemoving] = useState(false);
  const isAdmin = member.role === "ADMIN";
  const fail = (error: unknown) => toast.error(errorText(t, error));
  const toggleRole = () => {
    const role = isAdmin ? "MEMBER" : "ADMIN";
    setRole.mutate({ userId: member.userId, role }, { onError: fail });
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon-sm" />}
          aria-label={t("groups.actionsFor", { name: member.name })}
        >
          <EllipsisIcon aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-48">
          {!isReadOnly && <RoleItem isAdmin={isAdmin} onClick={toggleRole} />}
          <DropdownMenuItem
            variant="destructive"
            onClick={() => {
              setRemoving(true);
            }}
          >
            <UserMinusIcon aria-hidden /> {t("groups.remove")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RemoveDialog
        member={member}
        open={removing}
        onOpenChange={setRemoving}
        onRemove={() => remove.mutateAsync(member.userId)}
        onFail={fail}
      />
    </>
  );
}

function RoleItem({
  isAdmin,
  onClick,
}: {
  isAdmin: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <DropdownMenuItem onClick={onClick}>
      <ShieldCheckIcon aria-hidden />{" "}
      {t(isAdmin ? "groups.demote" : "groups.promote")}
    </DropdownMenuItem>
  );
}

function RemoveDialog({
  member,
  open,
  onOpenChange,
  onRemove,
  onFail,
}: {
  member: ConversationMember;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRemove: () => Promise<unknown>;
  onFail: (error: unknown) => void;
}) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t("groups.removeTitle", { name: member.name })}
      confirmLabel={t("groups.remove")}
      onConfirm={async () => {
        await onRemove().catch((error: unknown) => {
          onFail(error);
          throw error;
        });
      }}
    />
  );
}
