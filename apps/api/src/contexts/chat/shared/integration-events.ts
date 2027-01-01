/**
 * Somebody wrote a message. It has no text: whoever needs more asks `MessageNotices`. There is none for a message about a call, which notifies
 * nobody.
 */
export class MessageSent {
  constructor(
    readonly organizationId: string,
    readonly conversationId: string,
    readonly messageId: string,
  ) {}
}

/** Somebody was removed from a group or a channel, or left it. Their call in it ends. */
export class ConversationLeft {
  constructor(
    readonly organizationId: string,
    readonly conversationId: string,
    readonly userId: string,
  ) {}
}

/** A group or a channel is gone for everybody. A call in it ends, and the recordings of its calls stay. */
export class ConversationDeleted {
  constructor(
    readonly organizationId: string,
    readonly conversationId: string,
  ) {}
}
