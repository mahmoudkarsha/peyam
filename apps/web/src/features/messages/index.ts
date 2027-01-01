export { ChatSession } from "./presentation/chat-session";
export { ForgetsOtherPeople } from "./presentation/forgets-other-people";

/** Loads the page when its address is opened. */
export const loadConversationPage = async () => ({
  Component: (await import("./presentation/conversation-page"))
    .ConversationPage,
});
