import { useId, useState, type ReactElement, type ReactNode } from "react";
import { Trans, useTranslation } from "react-i18next";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "../primitives/alert-dialog";
import { Button } from "../primitives/button";
import { Input } from "../primitives/input";
import { Label } from "../primitives/label";

/** Props of {@link ConfirmDialog}. */
export interface ConfirmDialogProps {
  /** The button that opens the dialog; without it, `open` and `onOpenChange` control the dialog. */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  /** Whether the confirm button warns: the action can't be taken back. */
  destructive?: boolean;
  /** What the user has to type before the button works, such as the name of what is deleted. */
  confirmText?: string;
  /** A field that goes with the question, such as why. Whoever gives it keeps what was typed, and empties it. */
  children?: ReactNode;
  /** The dialog is busy until the promise ends. It closes when it succeeds, and stays when it fails. */
  onConfirm: () => unknown;
}

/** Asks before an action that can't be taken back. */
export function ConfirmDialog({
  trigger,
  open: givenOpen,
  onOpenChange,
  ...content
}: ConfirmDialogProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const setOpen = (open: boolean) => {
    setOwnOpen(open);
    onOpenChange?.(open);
  };

  return (
    <AlertDialog
      open={givenOpen ?? ownOpen}
      onOpenChange={(open) => {
        if (!busy) setOpen(open);
      }}
    >
      {trigger && <AlertDialogTrigger render={trigger} />}
      <AlertDialogContent>
        <Question
          {...content}
          busy={busy}
          setBusy={setBusy}
          close={() => {
            setOpen(false);
          }}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}

type QuestionProps = Omit<
  ConfirmDialogProps,
  "trigger" | "open" | "onOpenChange"
> & {
  busy: boolean;
  setBusy: (busy: boolean) => void;
  close: () => void;
};

/** The inside of the dialog. It is new each time the dialog opens, so what was typed is gone. */
function Question(props: QuestionProps) {
  const { title, description, confirmText, children, busy } = props;
  const [typed, setTyped] = useState("");
  const { t } = useTranslation();

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        {description && (
          <AlertDialogDescription>{description}</AlertDialogDescription>
        )}
      </AlertDialogHeader>
      {children}
      {confirmText !== undefined && (
        <TypeToConfirm text={confirmText} typed={typed} onType={setTyped} />
      )}
      <AlertDialogFooter>
        <AlertDialogCancel disabled={busy}>
          {t("confirm.cancel")}
        </AlertDialogCancel>
        <ConfirmButton
          {...props}
          blocked={confirmText !== undefined && typed !== confirmText}
        />
      </AlertDialogFooter>
    </>
  );
}

function ConfirmButton({
  confirmLabel,
  destructive = true,
  onConfirm,
  busy,
  blocked,
  setBusy,
  close,
}: QuestionProps & { blocked: boolean }) {
  const { t } = useTranslation();

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
      close();
    } catch {
      // Whoever gave `onConfirm` says what went wrong. The dialog stays open.
    }
    setBusy(false);
  }

  return (
    <Button
      variant={destructive ? "destructive" : "default"}
      disabled={busy || blocked}
      onClick={() => void confirm()}
    >
      {busy ? t("confirm.working") : (confirmLabel ?? t("confirm.confirm"))}
    </Button>
  );
}

function TypeToConfirm({
  text,
  typed,
  onType,
}: {
  text: string;
  typed: string;
  onType: (typed: string) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        <span>
          <Trans
            i18nKey="confirm.type"
            values={{ text }}
            components={{ code: <span className="font-mono font-semibold" /> }}
          />
        </span>
      </Label>
      <Input
        id={id}
        value={typed}
        autoComplete="off"
        onChange={(event) => {
          onType(event.target.value);
        }}
      />
    </div>
  );
}
