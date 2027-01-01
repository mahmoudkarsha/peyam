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
import { agree, dismiss } from "../data/call-actions";
import type { CallState } from "../domain/call-state";

/** Asks before a call that is recorded begins. Before the answer, no microphone is open and nobody is called. */
export function RecordedQuestion({ call }: { call: CallState }) {
  const { t } = useTranslation();
  const isStart = call.way === "OUT";
  const withCamera = isStart && call.video;
  return (
    <AlertDialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) dismiss();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("calls.recordedTitle")}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("calls.recordedText")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <Button variant="outline" onClick={dismiss}>
            {t("calls.cancel")}
          </Button>
          {withCamera && (
            <Button
              variant="outline"
              onClick={() => {
                agree(false);
              }}
            >
              {t("calls.withoutCamera")}
            </Button>
          )}
          <Button
            onClick={() => {
              agree(withCamera);
            }}
          >
            {t(isStart ? "calls.start" : "calls.joinCall")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
