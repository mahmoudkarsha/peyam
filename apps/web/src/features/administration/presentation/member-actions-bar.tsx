import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Role } from "@/features/authentication";
import { ReadOnlyHint, useIsReadOnly } from "@/features/plan";
import { useSignEverybodyOut } from "../data/member-queries";
import { AddMemberDialog } from "./add-member-dialog";
import { InviteDialog } from "./invite-dialog";
import { TemporaryPasswordDialog } from "@newstarters/talk-ui/components/temporary-password-dialog";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";

/** Adding people, and signing everybody else out. */
export function MemberActionsBar({ caller }: { caller: Role }) {
  const isReadOnly = useIsReadOnly();
  return (
    <>
      {isReadOnly ? <ReadOnlyHint /> : <AddPeople caller={caller} />}
      <SignEverybodyOut />
    </>
  );
}

function AddPeople({ caller }: { caller: Role }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<"invite" | "add">();
  const [added, setAdded] = useState<{ email: string; password: string }>();
  const close = () => {
    setOpen(undefined);
  };
  return (
    <>
      <Button
        onClick={() => {
          setOpen("invite");
        }}
      >
        {t("administration.invite")}
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          setOpen("add");
        }}
      >
        {t("administration.addWithPassword")}
      </Button>
      {open === "invite" && <InviteDialog onClose={close} />}
      {open === "add" && (
        <AddMemberDialog
          caller={caller}
          onClose={close}
          onAdded={(member) => {
            close();
            setAdded(member);
          }}
        />
      )}
      {added && (
        <TemporaryPasswordDialog
          {...added}
          onClose={() => {
            setAdded(undefined);
          }}
        />
      )}
    </>
  );
}

function SignEverybodyOut() {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const signOut = useSignEverybodyOut();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline">{t("administration.signOutAll")}</Button>
      }
      title={t("administration.signOutAllTitle")}
      description={t("administration.signOutAllText")}
      confirmLabel={t("administration.signOutAll")}
      onConfirm={() =>
        attempt(signOut.mutateAsync(), t("administration.signedOutAll"))
      }
    />
  );
}
