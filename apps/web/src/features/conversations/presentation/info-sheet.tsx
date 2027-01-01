import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@newstarters/talk-ui/primitives/sheet";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import type { Conversation } from "../data/types";
import { useTitle } from "./use-labels";
import { DirectInfo } from "./direct-info";
import { GroupInfo } from "./group-info";

const TITLES = {
  DIRECT: "chats.contactInfo",
  GROUP: "groups.groupInfo",
  CHANNEL: "groups.channelInfo",
} as const;

/** Who is in a conversation, and what may be done with it. */
export function InfoSheet({
  conversation,
  me,
  open,
  onOpenChange,
  actions,
}: {
  conversation: Conversation;
  me: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What another feature offers here, such as the export of the messages. */
  actions?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const title = useTitle()(conversation);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={i18n.dir() === "rtl" ? "left" : "right"}>
        <SheetHeader>
          <SheetTitle>{t(TITLES[conversation.type])}</SheetTitle>
          <SheetDescription>
            <bdi>{title}</bdi>
          </SheetDescription>
        </SheetHeader>
        <div className="grid min-h-0 flex-1 content-start gap-4 overflow-y-auto px-4 pb-4">
          {conversation.type === "DIRECT" ? (
            <DirectInfo conversation={conversation} />
          ) : (
            <GroupInfo
              conversation={conversation}
              me={me}
              onGone={() => {
                onOpenChange(false);
              }}
            />
          )}
          {actions}
        </div>
      </SheetContent>
    </Sheet>
  );
}
