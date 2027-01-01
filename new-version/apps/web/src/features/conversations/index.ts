export {
  clearActivity,
  setFailed,
  setTyping,
  useTyping,
} from "./data/activity";
export {
  cachedConversations,
  changeConversations,
  CURSOR,
  forgetConversation,
  putConversation,
  useConversation,
  useConversations,
  useUnreadCount,
} from "./data/conversation-queries";
export { CONVERSATIONS_KEY, membersKey, PRESENCE_KEY } from "./data/keys";
export { forgetShownPeople, usePresences } from "./data/member-queries";
export { contentUrl } from "./data/picture";
export { withMessage, withReceipt } from "./domain/conversation";
export { ConversationAvatar, PersonAvatar } from "./presentation/avatars";
export { InfoSheet } from "./presentation/info-sheet";
export { NamedLine } from "./presentation/named-line";
export {
  usePresenceLabel,
  usePreviewText,
  useTitle,
} from "./presentation/use-labels";

/** Loads the layout when its address is opened. */
export const loadConversationsLayout = async () => ({
  Component: (await import("./presentation/conversations-layout"))
    .ConversationsLayout,
});
/** Loads the page when its address is opened. */
export const loadNoConversationPage = async () => ({
  Component: (await import("./presentation/no-conversation-page"))
    .NoConversationPage,
});
