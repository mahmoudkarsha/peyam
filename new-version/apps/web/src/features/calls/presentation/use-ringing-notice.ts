import { useEffect } from "react";
import { useUser } from "@/features/authentication";
import { showRinging } from "@/features/notifications";
import type { CallState } from "../domain/call-state";

/** Also rings as a notification while the page is behind other windows, until the call is taken, declined or over. */
export function useRingingNotice(call: CallState, body: string): void {
  const organizationId = useUser().data?.activeOrganization?.id;
  const { callId, video, me, target } = call;
  const { title, conversationId } = target;
  useEffect(() => {
    if (callId === undefined || organizationId === undefined) return;
    return showRinging(me.userId, {
      callId,
      organizationId,
      conversationId,
      video,
      title,
      body,
    });
  }, [callId, organizationId, conversationId, video, title, body, me.userId]);
}
