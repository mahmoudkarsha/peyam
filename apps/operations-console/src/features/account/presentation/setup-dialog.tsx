import { CodeForm } from "@newstarters/talk-ui/components/auth/code-form";
import { SetupKey } from "@newstarters/talk-ui/components/auth/setup-key";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@newstarters/talk-ui/primitives/dialog";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/errors/error-text";
import { useConfirmTwoFactor } from "../data/two-factor-queries";

/** Props of {@link SetupDialog}. */
export interface SetupDialogProps {
  /** The `otpauth://` address with the new key. */
  uri: string;
  /** A code of the authenticator was right: the second step is on. */
  onConfirmed: () => void;
  onCancel: () => void;
}

/** Puts the key into an authenticator app, and checks that it works. */
export function SetupDialog({ uri, onConfirmed, onCancel }: SetupDialogProps) {
  const { t } = useTranslation();
  const confirm = useConfirmTwoFactor();
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onCancel();
      }}
    >
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("twoFactor.setupTitle")}</DialogTitle>
          <DialogDescription>{t("twoFactor.setupText")}</DialogDescription>
        </DialogHeader>
        <SetupKey uri={uri} />
        <CodeForm
          label={t("twoFactor.code")}
          submitLabel={t("twoFactor.enable")}
          isBusy={confirm.isPending}
          error={confirm.isError ? errorText(t, confirm.error) : undefined}
          onCode={(code) => {
            confirm.mutate(code, { onSuccess: onConfirmed });
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
