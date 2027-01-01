import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import { EllipsisIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Role } from "@/features/authentication";
import { useIsReadOnly } from "@/features/plan";
import {
  type Member,
  useRemoveFromOrganization,
  useSignMemberOut,
} from "../data/member-queries";
import { actionsFor, type MemberActions } from "../domain/member-rules";
import { EditMemberDialog } from "./edit-member-dialog";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";

type Open = "edit" | "signOut" | "remove" | undefined;

/** What can be done with one member, behind one button. Nothing is shown that the caller may not do. */
export function MemberRowActions({
  member,
  caller,
  isSelf,
}: {
  member: Member;
  caller: Role;
  isSelf: boolean;
}) {
  const [open, setOpen] = useState<Open>();
  const isReadOnly = useIsReadOnly();
  const actions = actionsFor(caller, { role: member.role, isSelf });
  if (!actions.edit) return null;
  // A read-only organization changes nobody, and still signs them out and removes them.
  if (isReadOnly && !actions.signOut && !actions.remove) return null;
  return (
    <>
      <Menu
        name={member.name}
        actions={isReadOnly ? { ...actions, edit: false } : actions}
        onChoose={setOpen}
      />
      {open === "edit" && (
        <EditMemberDialog
          member={member}
          caller={caller}
          changesRole={actions.changeRole}
          onClose={() => {
            setOpen(undefined);
          }}
        />
      )}
      <Confirmations member={member} open={open} onChange={setOpen} />
    </>
  );
}

function Menu({
  name,
  actions,
  onChoose,
}: {
  name: string;
  actions: MemberActions;
  onChoose: (open: Open) => void;
}) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("administration.actionsFor", { name })}
          />
        }
      >
        <EllipsisIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <MenuItems actions={actions} onChoose={onChoose} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MenuItems({
  actions,
  onChoose,
}: {
  actions: MemberActions;
  onChoose: (open: Open) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      {actions.edit && (
        <DropdownMenuItem
          onClick={() => {
            onChoose("edit");
          }}
        >
          {t("administration.edit")}
        </DropdownMenuItem>
      )}
      {actions.signOut && (
        <DropdownMenuItem
          onClick={() => {
            onChoose("signOut");
          }}
        >
          {t("administration.signOutMember")}
        </DropdownMenuItem>
      )}
      {actions.remove && (
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            onChoose("remove");
          }}
        >
          {t("administration.remove")}
        </DropdownMenuItem>
      )}
    </>
  );
}

function Confirmations({
  member: { userId, name },
  open,
  onChange,
}: {
  member: Member;
  open: Open;
  onChange: (open: Open) => void;
}) {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const signOut = useSignMemberOut();
  const remove = useRemoveFromOrganization();
  const close = (isOpen: boolean) => {
    if (!isOpen) onChange(undefined);
  };
  return (
    <>
      <ConfirmDialog
        open={open === "signOut"}
        onOpenChange={close}
        title={t("administration.signOutTitle", { name })}
        description={t("administration.signOutText")}
        confirmLabel={t("administration.signOutMember")}
        onConfirm={() =>
          attempt(
            signOut.mutateAsync({ userId }),
            t("administration.signedOut", { name }),
          )
        }
      />
      <ConfirmDialog
        open={open === "remove"}
        onOpenChange={close}
        title={t("administration.removeTitle", { name })}
        description={t("administration.removeText")}
        confirmLabel={t("administration.remove")}
        onConfirm={() =>
          attempt(
            remove.mutateAsync({ userId }),
            t("administration.removed", { name }),
          )
        }
      />
    </>
  );
}
