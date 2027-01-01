import { randomUUID } from "node:crypto";
import { ownerDatabase } from "../databases.js";

/**
 * A row to add to a table: its fields are the columns. Its organization is added to it, and an ID when the table has one
 * and the row says none.
 */
export type WantedRow = readonly [
  table: string,
  row: Readonly<Record<string, unknown>>,
];

const tomorrow = () => new Date(Date.now() + 24 * 60 * 60_000).toISOString();

/** How many rows an organization got, by table. */
export interface Everything {
  readonly organizationId: string;
  readonly rows: ReadonlyMap<string, number>;
}

const columnOf = (field: string) =>
  field.replaceAll(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

/** The tables that have an `id`. One that only joins two others has none. */
const WITH_ID = `select n.nspname || '.' || c.relname as name
  from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
  where a.attname = 'id' and not a.attisdropped and c.relkind in ('r', 'p')`;

/** Adds these rows as the owner of the tables. */
export async function addRows(
  organizationId: string,
  wanted: readonly WantedRow[],
): Promise<Everything> {
  const { client, query } = ownerDatabase();
  const rows = new Map<string, number>();
  await client.connect();
  try {
    const found = await query<{ name: string }>(organizationId, WITH_ID);
    const withId = new Set(found.map(({ name }) => name));
    for (const [table, row] of wanted) {
      const id = withId.has(table) ? { id: randomUUID() } : {};
      const whole = { ...id, ...row, organizationId };
      const columns = Object.keys(whole).map(columnOf);
      // One after the other: a row refers to those before it.
      // oxlint-disable-next-line no-await-in-loop
      await query(
        organizationId,
        `insert into ${table} (${columns.join(", ")})
         values (${columns.map((_, index) => `$${String(index + 1)}`).join(", ")})`,
        Object.values(whole),
      );
      rows.set(table, (rows.get(table) ?? 0) + 1);
    }
  } finally {
    await client.end();
  }
  return { organizationId, rows };
}

/** A call that somebody started, with everything that is kept of one. */
export function rowsOfCall({
  callId,
  recordingId,
  userId,
}: {
  readonly callId: string;
  readonly recordingId: string;
  readonly userId: string;
}): readonly WantedRow[] {
  const startedAt = new Date().toISOString();
  const call = { conversationId: randomUUID(), startedByUserId: userId };
  return [
    [
      "calls.calls",
      {
        ...call,
        id: callId,
        conversationType: "GROUP",
        route: "MEDIA_SERVER",
        status: "ONGOING",
        video: false,
        recorded: true,
        startedAt,
      },
    ],
    [
      "calls.call_participants",
      { callId, userId, state: "JOINED", joinedAt: startedAt },
    ],
    [
      "calls.recordings",
      {
        ...call,
        id: recordingId,
        callId,
        conversationType: "GROUP",
        video: false,
        participantUserIds: [userId],
        status: "FAILED",
        storageKey: `recordings/${recordingId}.mp4`,
        startedAt,
      },
    ],
    ["calls.recording_accesses", { recordingId, userId, action: "DELETE" }],
    ["calls.media_server_events", { eventKey: randomUUID() }],
  ];
}

/** A row for every table of the areas that has something of an organization. A new table gets its row here. */
export function rowsOfAreas(): readonly WantedRow[] {
  const [conversationId, userId] = [randomUUID(), randomUUID()];
  const fileId = randomUUID();
  return [
    ["organizations.organization_standings", {}],
    ["organizations.organization_settings", {}],
    [
      "organizations.member_profiles",
      { userId: randomUUID(), handle: "mia", handleKey: "mia" },
    ],
    [
      "organizations.contacts",
      { userId: randomUUID(), contactUserId: randomUUID() },
    ],
    [
      "organizations.storage_usages",
      { customerId: randomUUID(), usedBytes: 5 },
    ],
    [
      "chat.conversations",
      {
        id: conversationId,
        type: "GROUP",
        name: "Everybody",
        createdByUserId: userId,
        memberCount: 1,
        lastNumber: 1,
      },
    ],
    ["chat.conversation_members", { conversationId, userId, role: "ADMIN" }],
    ["chat.conversation_removals", { conversationId, userId }],
    [
      "chat.messages",
      {
        conversationId,
        number: 1,
        clientMessageId: randomUUID(),
        senderUserId: userId,
        type: "TEXT",
        text: "Hi",
      },
    ],
    [
      "chat.files",
      {
        id: fileId,
        uploadedBy: randomUUID(),
        purpose: "MESSAGE",
        name: "a.webp",
        contentType: "image/webp",
        sizeBytes: 2,
        storedBytes: 4,
      },
    ],
    [
      "chat.file_pictures",
      { fileId, size: "SMALL", fileKey: randomUUID(), sizeBytes: 2 },
    ],
    ["chat.content_removals", { fileKey: randomUUID() }],
    ["chat.storage_usages", { fileBytes: 4 }],
    ...rowsOfCall({
      callId: randomUUID(),
      recordingId: randomUUID(),
      userId: randomUUID(),
    }),
  ];
}

/** The same, with those of the login. */
export async function everythingOfOrganization(
  organizationId: string,
  memberId: string,
): Promise<Everything> {
  return addRows(organizationId, [
    ...rowsOfAreas(),
    [
      "public.invitations",
      {
        inviterId: memberId,
        email: "new@example.test",
        role: "member",
        status: "pending",
        expiresAt: tomorrow(),
      },
    ],
  ]);
}

/** How many rows of the organization are still in these tables. */
export async function leftOf({
  organizationId,
  rows,
}: Everything): Promise<Record<string, number>> {
  const { client, query } = ownerDatabase();
  const left: Record<string, number> = {};
  await client.connect();
  try {
    for (const table of rows.keys()) {
      // oxlint-disable-next-line no-await-in-loop -- one connection
      const [row] = await query<{ count: number }>(
        organizationId,
        `select count(*)::int as count from ${table} where organization_id = $1`,
        [organizationId],
      );
      left[table] = row?.count ?? 0;
    }
  } finally {
    await client.end();
  }
  return left;
}
