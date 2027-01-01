import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@newstarters/talk-ui/primitives/alert-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { FieldError } from "@newstarters/talk-ui/primitives/field";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/errors/error-text";
import {
  type RecordingNotice as Notice,
  useConfirmNotice,
  useNotice,
} from "../data/organization-queries";

/**
 * Tells every member that calls are recorded, or no longer are, until they confirm that they read it (ADR 0006). Nothing but
 * the button closes it. When it couldn't be loaded, nothing is shown; it is asked again.
 */
export function RecordingNotice({
  organization,
}: {
  organization: string | undefined;
}) {
  const { data: notice } = useNotice();
  if (notice?.status !== "PENDING" || notice.changedAt === undefined)
    return null;
  return (
    <PendingNotice
      notice={notice}
      changedAt={notice.changedAt}
      organization={organization ?? ""}
    />
  );
}

function PendingNotice({
  notice,
  changedAt,
  organization,
}: {
  notice: Notice;
  changedAt: string;
  organization: string;
}) {
  const { t } = useTranslation();
  const confirm = useConfirmNotice();
  const state = notice.recordingEnabled ? "on" : "off";
  return (
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t(`recordingNotice.${state}Title`)}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t(`recordingNotice.${state}Text`, { organization })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {confirm.isError && (
          <FieldError>{errorText(t, confirm.error)}</FieldError>
        )}
        <AlertDialogFooter>
          <Button
            disabled={confirm.isPending}
            onClick={() => {
              confirm.mutate({ data: { changedAt } });
            }}
          >
            {t("recordingNotice.confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
