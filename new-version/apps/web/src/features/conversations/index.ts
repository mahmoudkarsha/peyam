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
/** Loads the page when its address is opened. */
export const loadConversationPage = async () => ({
  Component: (await import("./presentation/conversation-page"))
    .ConversationPage,
});
