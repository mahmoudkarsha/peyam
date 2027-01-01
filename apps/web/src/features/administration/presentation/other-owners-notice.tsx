import { ButtonLink } from "@newstarters/talk-ui/components/button-link";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@newstarters/talk-ui/primitives/alert-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useTranslation } from "react-i18next";
import {
  type User,
  useFirstPassword,
  useUser,
} from "@/features/authentication";
import { useMembers } from "../data/member-queries";

/**
 * Tells an owner, right after they replaced the password that somebody else made, who is an owner too (ADR 0006). Whoever knew that
 * password could have made one. Nothing when they are the only one.
 */
export function OtherOwnersNotice() {
  const { data: user } = useUser();
  const { wasChosen, forget } = useFirstPassword();
  if (!wasChosen || user?.activeOrganization?.role !== "owner") return null;
  return <OtherOwners user={user} onClose={forget} />;
}

function OtherOwners({ user, onClose }: { user: User; onClose: () => void }) {
  const { t } = useTranslation();
  const { data } = useMembers({ role: "OWNER" });
  const others = (data?.items ?? []).filter(({ userId }) => userId !== user.id);
  if (others.length === 0) return null;
  return (
    <AlertDialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("administration.otherOwnersTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("administration.otherOwnersText", {
              organization: user.activeOrganization?.name,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="grid max-h-60 gap-2 overflow-y-auto text-sm">
          {others.map(({ userId, name, email }) => (
            <li key={userId} className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              <p className="truncate text-muted-foreground">
                <bdi>{email}</bdi>
              </p>
            </li>
          ))}
        </ul>
        <AlertDialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("administration.otherOwnersClose")}
          </Button>
          <ButtonLink to="/administration/members?role=OWNER" onClick={onClose}>
            {t("administration.otherOwnersLink")}
          </ButtonLink>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
