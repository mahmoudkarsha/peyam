import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@newstarters/talk-ui/primitives/sheet";
import { MicOffIcon, UsersIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { endForAll } from "../data/call-queries";
import type { CallState } from "../domain/call-state";
import { tilesOf, type MediaView, type Tile } from "../domain/media";
import { CallPersonAvatar } from "./call-avatar";
import { PersonActions } from "./person-actions";
import { useIsModerator } from "./use-moderator";
import { useRefusalText } from "./use-refusal-text";

/** Who is in the call, and what those who run it can do with each. */
export function PeopleSheet({
  call,
  media,
}: {
  call: CallState;
  media: MediaView;
}) {
  const { t } = useTranslation();
  const isModerator = useIsModerator(call);
  const { people, screen } = tilesOf(call, media);
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            className="h-11"
            aria-label={`${t("calls.people")}: ${t("calls.participants", { count: people.length })}`}
          />
        }
      >
        <UsersIcon aria-hidden data-icon="inline-start" />
        {people.length}
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t("calls.people")}</SheetTitle>
          <SheetDescription>{t("calls.peopleText")}</SheetDescription>
        </SheetHeader>
        <ul className="grid min-h-0 flex-1 content-start gap-1 overflow-y-auto px-4">
          {people.map((tile) => (
            <PersonRow
              key={tile.key}
              tile={tile}
              callId={isModerator && !tile.isMe ? call.callId : undefined}
              hasScreen={screen?.person.userId === tile.person.userId}
            />
          ))}
        </ul>
        {isModerator && call.callId !== undefined && (
          <SheetFooter>
            <EndForAll callId={call.callId} />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

function PersonRow({
  tile,
  callId,
  hasScreen,
}: {
  tile: Tile;
  /** Only when the user may change something about this person. */
  callId: string | undefined;
  hasScreen: boolean;
}) {
  const { t } = useTranslation();
  const name = tile.person.name || t("calls.unknown");
  return (
    <li className="flex min-h-12 min-w-0 items-center gap-3">
      <CallPersonAvatar person={{ ...tile.person, name }} size="md" />
      <span className="min-w-0 flex-1 truncate">
        <bdi>{name}</bdi>
        {tile.isMe && ` (${t("calls.you")})`}
      </span>
      {tile.isMuted && (
        <>
          <MicOffIcon
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="sr-only">{t("calls.muted")}</span>
        </>
      )}
      {callId !== undefined && (
        <PersonActions
          callId={callId}
          userId={tile.person.userId}
          name={name}
          sends={{
            MICROPHONE: !tile.isMuted,
            CAMERA: tile.picture !== undefined,
            SCREEN: hasScreen,
          }}
        />
      )}
    </li>
  );
}

function EndForAll({ callId }: { callId: string }) {
  const { t } = useTranslation();
  const refusalText = useRefusalText();
  return (
    <ConfirmDialog
      trigger={<Button variant="destructive">{t("calls.mod.endAll")}</Button>}
      title={t("calls.mod.endAllTitle")}
      description={t("calls.mod.endAllText")}
      confirmLabel={t("calls.mod.endAll")}
      onConfirm={async () => {
        try {
          await endForAll(callId);
        } catch (error) {
          toast.error(refusalText(error));
          throw error;
        }
      }}
    />
  );
}
