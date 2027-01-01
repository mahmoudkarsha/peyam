import { RecoveryCodes } from "@newstarters/talk-ui/components/auth/recovery-codes";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@newstarters/talk-ui/primitives/dialog";
import { useTranslation } from "react-i18next";

/** The recovery codes, shown once. */
export function RecoveryCodesDialog({
  codes,
  onDone,
}: {
  codes: readonly string[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onDone();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("twoFactor.saveCodesTitle")}</DialogTitle>
          <DialogDescription>{t("twoFactor.saveCodesText")}</DialogDescription>
        </DialogHeader>
        <RecoveryCodes codes={codes} />
        <DialogFooter>
          <Button onClick={onDone}>{t("twoFactor.codesSaved")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
