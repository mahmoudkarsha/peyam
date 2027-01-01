/** The keys of what the chat loads. All begin with `chat`, so that a new organization forgets them together. */
export const CHAT_KEY = ["chat"] as const;
/** The list of conversations. */
export const CONVERSATIONS_KEY = ["chat", "conversations"] as const;
/** Who is online. */
export const PRESENCE_KEY = ["chat", "presence"] as const;
/** The members of one conversation. */
export const membersKey = (conversationId: string) =>
  ["chat", "members", conversationId] as const;
