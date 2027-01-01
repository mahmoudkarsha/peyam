import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@newstarters/talk-ui/primitives/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import {
  MegaphoneIcon,
  SquarePenIcon,
  UserRoundIcon,
  UsersIcon,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useUser } from "@/features/authentication";
import { findByHandle, useContactActions } from "../data/contacts";
import { useOpenDirect } from "../data/conversation-actions";
import { AddByHandle } from "./add-by-handle";
import { NewGroupForm } from "./new-group-form";
import { useSayError } from "./use-say-error";

type Kind = "DIRECT" | "GROUP" | "CHANNEL";

const TITLES = {
  DIRECT: "chats.newChat",
  GROUP: "chats.newGroup",
  CHANNEL: "chats.newChannel",
} as const;

/** The button for a new chat, group or channel, with its dialog. */
export function NewMenu() {
  const { t } = useTranslation();
  const [kind, setKind] = useState<Kind>();
  const close = () => {
    setKind(undefined);
  };
  return (
    <>
      <KindMenu onPick={setKind} />
      <Dialog
        open={kind !== undefined}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {kind && (
            <DialogHeader>
              <DialogTitle>{t(TITLES[kind])}</DialogTitle>
            </DialogHeader>
          )}
          {kind === "DIRECT" && <NewDirect onDone={close} />}
          {(kind === "GROUP" || kind === "CHANNEL") && (
            <NewGroupForm type={kind} onDone={close} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function KindMenu({ onPick }: { onPick: (kind: Kind) => void }) {
  const { t } = useTranslation();
  const createsGroups = useUser().data?.createsGroups === true;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" />}
        aria-label={t("chats.new")}
      >
        <SquarePenIcon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem
          onClick={() => {
            onPick("DIRECT");
          }}
        >
          <UserRoundIcon aria-hidden /> {t("chats.newChat")}
        </DropdownMenuItem>
        {createsGroups && <GroupKinds onPick={onPick} />}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Only for who may make them. */
function GroupKinds({ onPick }: { onPick: (kind: Kind) => void }) {
  const { t } = useTranslation();
  return (
    <>
      <DropdownMenuItem
        onClick={() => {
          onPick("GROUP");
        }}
      >
        <UsersIcon aria-hidden /> {t("chats.newGroup")}
      </DropdownMenuItem>
      <DropdownMenuItem
        onClick={() => {
          onPick("CHANNEL");
        }}
      >
        <MegaphoneIcon aria-hidden /> {t("chats.newChannel")}
      </DropdownMenuItem>
    </>
  );
}

/** A new conversation with somebody by their handle. They are kept as a contact. */
function NewDirect({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const open = useOpenDirect();
  const { keep } = useContactActions(useSayError());
  const navigate = useNavigate();
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">{t("contacts.byHandle")}</p>
      <AddByHandle
        label={t("contacts.handle")}
        onAdd={async (handle) => {
          const person = await findByHandle(handle);
          const { id } = await open.mutateAsync(person.userId);
          keep.mutate(person);
          onDone();
          await navigate(`/chats/${id}`);
        }}
      />
    </div>
  );
}
