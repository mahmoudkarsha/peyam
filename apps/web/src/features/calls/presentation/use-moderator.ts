import { useUser } from "@/features/authentication";
import { useConversationOfCall } from "../data/call-queries";
import { mayModerate } from "../domain/call";
import type { CallState } from "../domain/call-state";

/** Whether the user may mute and remove others, and end the call for everybody. */
export function useIsModerator(call: CallState): boolean {
  const { data: user } = useUser();
  const isGroup = call.target.isGroup;
  const conversation = useConversationOfCall(
    isGroup ? call.target.conversationId : undefined,
  ).data;
  if (!user) return false;
  const role = user.activeOrganization?.role;
  return mayModerate(call, {
    userId: user.id,
    isGroupAdmin: isGroup && conversation?.myRole === "ADMIN",
    isOrganizationAdmin: role === "owner" || role === "admin",
  });
}
