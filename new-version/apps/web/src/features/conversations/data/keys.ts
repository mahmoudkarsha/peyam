/** The keys of what the chat loads. All begin with `chat`, so that a new organization forgets them together. */

/** The list of conversations. */
export const CONVERSATIONS_KEY = ["chat", "conversations"] as const;
/** Who is online. */
export const PRESENCE_KEY = ["chat", "presence"] as const;
/** The members of one conversation. */
export const membersKey = (conversationId: string) =>
  ["chat", "members", conversationId] as const;
/** What was loaded of one person: their bio and picture. */
export const profileKey = (userId: string | undefined) =>
  ["chat", "profile", userId] as const;
