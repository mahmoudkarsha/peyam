import { randomUUID } from "node:crypto";

/** Something that happened (event), or something to do (job). Its form is CloudEvents 1.0 (ASYNC-MSG-02). */
export interface Message<Data = unknown> {
  specversion: "1.0";
  /** Different for every message, and the same when it is sent again. Whoever receives it uses it to do the work once. */
  id: string;
  /** The app that sent it, and what it is: `api.order-placed`. */
  type: string;
  /** The app that sent it: `/api`. */
  source: string;
  /** The ID of what it is about, such as the order. */
  subject: string;
  /** When it happened, not when it was sent. */
  time: string;
  datacontenttype: "application/json";
  /** Whose data it is about, in a project with organizations. The receiver works only on that (TENANT-04b). */
  organizationid?: string;
  data: Data;
}

/** Events may have many receivers; a job has one (ASYNC-01). */
export type MessageKind = "event" | "job";

/** What the sender of a message has to say. */
export interface NewMessage<Data = unknown> {
  kind: MessageKind;
  /** Without the app's name: `order-placed`, or `send-invoice` for a job. */
  name: string;
  subject: string;
  data: Data;
  /**
   * The message is sent at this time, or a little later. It waits in the outbox, so a restart doesn't lose it. This is how to
   * build timers and pauses. Without it, or with a time that is over, it is sent at once.
   */
  sendAt?: Date;
}

/** @param app - The app's folder name. It may send only messages that start with it (ASYNC-RABBIT-02). */
export function createMessage<Data>(
  app: string,
  { name, subject, data, sendAt }: NewMessage<Data>,
): Message<Data> {
  const now = new Date();
  return {
    specversion: "1.0",
    id: randomUUID(),
    type: `${app}.${name}`,
    source: `/${app}`,
    subject,
    // A message that waits happens when its time comes, not when it was saved.
    time: (sendAt !== undefined && sendAt > now ? sendAt : now).toISOString(),
    datacontenttype: "application/json",
    data,
  };
}
