import { useTranslation } from "react-i18next";
import { useBeforeUnload, useBlocker } from "react-router";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../primitives/alert-dialog";

/**
 * Asks before the user leaves a page and loses what they typed. A router listens only to the newest blocker, so there is
 * none while there is nothing to lose: it would silence another one of the page.
 */
export function LeaveWarning({ when }: { when: boolean }) {
  return when ? <Asking /> : null;
}

function Asking() {
  const { t } = useTranslation();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname !== nextLocation.pathname,
  );
  // Closing the tab: the browser shows its own question.
  useBeforeUnload((event) => {
    event.preventDefault();
  });

  return (
    <AlertDialog
      open={blocker.state === "blocked"}
      // Every way of closing it, the Escape key too, means: stay.
      onOpenChange={(open) => {
        if (!open) blocker.reset?.();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("form.leaveTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("form.leaveText")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("form.stay")}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => blocker.proceed?.()}
          >
            {t("form.leave")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
