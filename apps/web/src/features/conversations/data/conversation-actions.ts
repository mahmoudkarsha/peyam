import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  addConversationMembers,
  createConversation,
  createFile,
  deleteConversation,
  openDirectConversation,
  removeConversationMember,
  updateConversation,
  updateConversationMember,
  type ConversationRole,
  type NewConversation,
} from "@/shared/http";
import { forgetConversation, putConversation } from "./conversation-queries";
import { membersKey } from "./keys";

/** Opens the direct conversation with a member, and makes it when there is none. */
export function useOpenDirect() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => openDirectConversation(userId),
    onSuccess: (conversation) => {
      putConversation(queries, conversation);
    },
  });
}

/** Makes a group or a channel. */
export function useCreateConversation() {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (input: NewConversation) => createConversation(input),
    onSuccess: (conversation) => {
      putConversation(queries, conversation);
    },
  });
}

/** The name or the picture of a group. A new picture is uploaded first. */
export function useChangeConversation(id: string) {
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (change: { name: string } | { picture: File }) => {
      if ("name" in change) return updateConversation(id, change);
      const { id: pictureFileId } = await createFile({
        purpose: "CONVERSATION_PICTURE",
        file: change.picture,
      });
      return updateConversation(id, { pictureFileId });
    },
    onSuccess: (conversation) => {
      putConversation(queries, conversation);
    },
  });
}

/** Adds, removes and changes members, and leaves and deletes a group. */
export function useMembershipActions(conversationId: string) {
  const queries = useQueryClient();
  const again = () =>
    queries.invalidateQueries({ queryKey: membersKey(conversationId) });
  const add = useMutation({
    mutationFn: (userIds: string[]) =>
      addConversationMembers(conversationId, { userIds }),
    onSuccess: async (conversation) => {
      putConversation(queries, conversation);
      await again();
    },
  });
  const setRole = useMutation({
    mutationFn: (member: { userId: string; role: ConversationRole }) =>
      updateConversationMember(conversationId, member.userId, {
        role: member.role,
      }),
    onSuccess: again,
  });
  const remove = useMutation({
    mutationFn: (userId: string) =>
      removeConversationMember(conversationId, userId),
    onSuccess: again,
  });
  const leave = useMutation({
    mutationFn: async (me: string) => {
      await removeConversationMember(conversationId, me);
    },
    onSuccess: () => {
      forgetConversation(queries, conversationId);
    },
  });
  const destroy = useMutation({
    mutationFn: () => deleteConversation(conversationId),
    onSuccess: () => {
      forgetConversation(queries, conversationId);
    },
  });
  return { add, setRole, remove, leave, destroy };
}
