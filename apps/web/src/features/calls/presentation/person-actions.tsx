import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import { EllipsisVerticalIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { muteSomebody, removeSomebody } from "../data/call-queries";
import type { Source } from "../domain/call";
import { useRefusalText } from "./use-refusal-text";

const SOURCES: readonly Source[] = ["MICROPHONE", "CAMERA", "SCREEN"];

/** Switches off what somebody sends, or takes them out of the call. Nobody can switch on what is another person's. */
export function PersonActions({
  callId,
  userId,
  name,
  sends,
}: {
  callId: string;
  userId: string;
  name: string;
  sends: Readonly<Record<Source, boolean>>;
}) {
  const { t } = useTranslation();
  const refusalText = useRefusalText();
  const [isAsking, setAsking] = useState(false);
  const attempt = async (work: Promise<void>) => {
    try {
      await work;
    } catch (error) {
      toast.error(refusalText(error));
      throw error;
    }
  };
  return (
    <>
      <PersonMenu
        name={name}
        sends={sends}
        onMute={(source) => {
          attempt(muteSomebody(callId, userId, source)).catch(() => undefined);
        }}
        onRemove={() => {
          setAsking(true);
        }}
      />
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setAsking}
        title={t("calls.mod.removeTitle", { name })}
        description={t("calls.mod.removeText")}
        confirmLabel={t("calls.mod.removeConfirm")}
        onConfirm={() => attempt(removeSomebody(callId, userId))}
      />
    </>
  );
}

function PersonMenu({
  name,
  sends,
  onMute,
  onRemove,
}: {
  name: string;
  sends: Readonly<Record<Source, boolean>>;
  onMute: (source: Source) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("calls.more", { name })}
          />
        }
      >
        <EllipsisVerticalIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-72">
        {SOURCES.filter((source) => sends[source]).map((source) => (
          <DropdownMenuItem
            key={source}
            onClick={() => {
              onMute(source);
            }}
          >
            {t(`calls.mod.${source}`, { name })}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onRemove}>
          {t("calls.mod.remove", { name })}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
