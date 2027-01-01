import { useTranslation } from "react-i18next";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../primitives/alert-dialog";
import { Button } from "../primitives/button";
import { CopyButton } from "./copy-button";

/**
 * The only time a temporary password is shown. It stays in the memory of this page until the dialog is closed, and nowhere
 * else. Only the button closes it, so that a stray key doesn't lose it.
 */
export function TemporaryPasswordDialog({
  email,
  password,
  onClose,
}: {
  /** Whom it is for. */
  email: string;
  password: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("temporaryPassword.title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("temporaryPassword.text", { email })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2 rounded-lg border bg-muted p-3">
          <code dir="ltr" className="min-w-0 flex-1 font-mono break-all">
            {password}
          </code>
          <CopyButton
            value={password}
            label={t("temporaryPassword.copy")}
            variant="outline"
          />
        </div>
        <AlertDialogFooter>
          <Button onClick={onClose}>{t("temporaryPassword.noted")}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
