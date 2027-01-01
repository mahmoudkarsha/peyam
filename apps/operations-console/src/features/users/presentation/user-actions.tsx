import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";
import { type PlatformUser, useAllow } from "../data/user-queries";
import { BlockDialog } from "./block-dialog";
import { SignOutDialog } from "./sign-out-dialog";

/** What can be done to one account. */
export function UserActions({ user }: { user: PlatformUser }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<"block" | "signOut">();
  const close = () => {
    setOpen(undefined);
  };
  return (
    <span className="inline-flex flex-wrap justify-end gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setOpen("signOut");
        }}
      >
        {t("users.signOut")}
        <span className="sr-only"> {user.email}</span>
      </Button>
      {user.banned ? (
        <Allow user={user} />
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setOpen("block");
          }}
        >
          {t("users.block")}
          <span className="sr-only"> {user.email}</span>
        </Button>
      )}
      {open === "block" && <BlockDialog user={user} onClose={close} />}
      {open === "signOut" && <SignOutDialog user={user} onClose={close} />}
    </span>
  );
}

function Allow({ user }: { user: PlatformUser }) {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const allow = useAllow();
  const { id: userId, email } = user;
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm">
          {t("users.allow")}
          <span className="sr-only"> {email}</span>
        </Button>
      }
      title={t("users.allowTitle", { email })}
      description={t("users.allowText")}
      confirmLabel={t("users.allow")}
      destructive={false}
      onConfirm={() =>
        attempt(allow.mutateAsync({ userId }), t("users.allowed", { email }))
      }
    />
  );
}
