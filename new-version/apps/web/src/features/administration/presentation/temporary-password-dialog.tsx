import { CopyButton } from "@peyam/ui/components/copy-button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@peyam/ui/primitives/alert-dialog";
import { Button } from "@peyam/ui/primitives/button";
import { useTranslation } from "react-i18next";

/**
 * The only time the password of a new member is shown. It stays in the memory of this page until the dialog is closed, and
 * nowhere else. Only the button closes it, so that a stray key doesn't lose it.
 */
export function TemporaryPasswordDialog({
  email,
  password,
  onClose,
}: {
  email: string;
  password: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t("administration.passwordShownTitle")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("administration.passwordShownText", { email })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2 rounded-lg border bg-muted p-3">
          <code dir="ltr" className="min-w-0 flex-1 font-mono break-all">
            {password}
          </code>
          <CopyButton
            value={password}
            label={t("administration.copyPassword")}
            variant="outline"
          />
        </div>
        <AlertDialogFooter>
          <Button onClick={onClose}>{t("administration.passwordNoted")}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
