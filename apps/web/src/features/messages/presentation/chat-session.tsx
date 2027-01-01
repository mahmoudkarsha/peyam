import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";
import { toast } from "sonner";
import { useUser } from "@/features/authentication";
import { useConversations, usePreviewText } from "@/features/conversations";
import { forgetRead } from "@/features/notifications";
import type { Message } from "../data/types";
import { useStore } from "@/shared/live/external-store";
import { liveState } from "@/shared/live/live";
import { localStore } from "@/shared/live/local-store";
import { noticeMessage } from "../data/message-notice";
import { isReading } from "../data/receipts";
import { startSession } from "../data/session";
import { playSound } from "./sounds";

const REASONS = {
  SIGNED_OUT: "messages.signedOut",
  SIGNED_IN_ELSEWHERE: "messages.signedInElsewhere",
  SIGNED_OUT_BY_ADMIN: "messages.signedOutByAdmin",
  ACCOUNT_BLOCKED: "messages.accountBlocked",
  MEMBERSHIP_ENDED: "messages.membershipEnded",
} as const;

/**
 * Stands around the pages of an organization: opens the offline store, then the live connection, so that messages arrive
 * and go out on every page.
 */
export function ChatSession() {
  const { data: user } = useUser();
  const userId = user?.id;
  const organizationId = user?.activeOrganization?.id;
  const ready = useStoreOf(userId, organizationId);
  const announcement = useSession(ready ? userId : undefined, organizationId);
  useSaysSuspended();
  if (!ready) return <LoadingView />;
  return (
    <>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {userId !== undefined && <ReadNotices userId={userId} />}
      <Outlet />
    </>
  );
}

/** Takes the notification of a conversation away once it is read, also when that was on another device. */
function ReadNotices({ userId }: { userId: string }) {
  const { data } = useConversations();
  const before = useRef<readonly string[]>([]);
  const read = data
    ?.filter(({ unreadCount }) => unreadCount === 0)
    .map(({ id }) => id)
    .toSorted()
    .join(" ");
  useEffect(() => {
    if (read === undefined) return;
    const ids = read === "" ? [] : read.split(" ");
    // Only what was read just now: a push may already show a message that this page is still to catch up with.
    const fresh = ids.filter((id) => !before.current.includes(id));
    before.current = ids;
    if (fresh.length > 0) void forgetRead(userId, fresh);
  }, [userId, read]);
  return null;
}

/** Says on every page that the organization was suspended meanwhile; the list of chats keeps saying it. */
function useSaysSuspended(): void {
  const { t } = useTranslation();
  const state = useStore(liveState);
  const isSuspended =
    (state.status === "refused" &&
      state.code === "ORGANIZATION_SUSPENDED" &&
      state.isSaid !== true) ||
    (state.status === "ended" && state.reason === "ORGANIZATION_SUSPENDED");
  useEffect(() => {
    if (isSuspended)
      toast.error(t("errors.ORGANIZATION_SUSPENDED"), { id: "suspended" });
  }, [isSuspended, t]);
}

/** Whether the offline store is the one of this person and organization: nothing may read it before. */
function useStoreOf(
  userId: string | undefined,
  organizationId: string | undefined,
): boolean {
  const [opened, setOpened] = useState<string>();
  const wanted =
    userId === undefined || organizationId === undefined
      ? undefined
      : `${userId}/${organizationId}`;
  useEffect(() => {
    if (userId === undefined || organizationId === undefined) return;
    void localStore.use(userId, organizationId).then(() => {
      setOpened(`${userId}/${organizationId}`);
    });
  }, [userId, organizationId]);
  return wanted !== undefined && opened === wanted;
}

/** @returns What screen readers are told about the newest message of somebody else. */
function useSession(
  userId: string | undefined,
  organizationId: string | undefined,
): string {
  const client = useQueryClient();
  const { t } = useTranslation();
  const preview = usePreviewText();
  const [announcement, setAnnouncement] = useState("");
  // The handlers follow the language without a new connection.
  const [handlers] = useState(() => ({ t, preview }));
  useEffect(() => {
    Object.assign(handlers, { t, preview });
  });

  useEffect(() => {
    if (userId === undefined || organizationId === undefined) return;
    return startSession(client, userId, {
      onNewMessage: (message: Message) => {
        const name = message.sender.name;
        const isOpen = isReading(message.conversationId);
        const text = handlers.preview(message, userId);
        if (!isOpen) {
          playSound("incoming");
          noticeMessage(client, { userId, organizationId }, message, text);
        }
        setAnnouncement(
          isOpen
            ? `${name}: ${text}`
            : handlers.t("messages.newFrom", { name }),
        );
      },
      onPoke: ({ name }) => {
        playSound("poke");
        toast(handlers.t("messages.pokedBy", { name }));
      },
      onSignedOut: (reason) => {
        const text = REASONS[reason as keyof typeof REASONS];
        toast.error(handlers.t(text));
      },
    });
  }, [client, userId, organizationId, handlers]);

  return announcement;
}
