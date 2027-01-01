// What was decided to be different in the new version. Only these tests may fail on it, and only with the error that is
// written here. With another error they fail as always, and they fail too when they pass: then the entry has to go.
//
// A test ends at its first difference. What it compares after that isn't compared for the new version.

/** One decided difference. */
export interface Decided {
  /** What the error must say. */
  differs: RegExp;
  /** The line of the test just before the one that fails, where the error alone could come from another place too. */
  after?: string;
  why: string;
  /** Where it was decided. */
  where: string;
}

type OfFile = Readonly<Record<string, Decided>>;

/** The change of a refusal's reason, as the runner prints it. */
const reason = (old: string, now: string): RegExp =>
  new RegExp(`-\\s+"why": "${old}",\\n\\s*\\+\\s+"why": "${now}",`);

const SAVED_AGAIN = {
  why: "A photo is saved again, as WebP and without its hidden data, so it has other bytes and another size",
  where: 'contract-rules.md, part 2, "files"',
};
const NO_COUNT = {
  differs: /Expected: 2\nReceived: undefined/,
  why: "Signing people out doesn't say how many logins ended",
  where: 'contract-rules.md, part 1, "Endpoints"',
};
const ONE_CUSTOMER = {
  differs: /409 ACCOUNT_IN_OTHER_CUSTOMER/,
  why: "Nobody belongs to two customers, and every organization of the tests is a customer",
  where: "plan.md, question 4",
};
const HIDDEN_FILE = {
  differs: reason("not-allowed", "not-found"),
  why: "A file that isn't theirs to see doesn't exist for them",
  where: "docs/guide/choices/authorization/index.md, AUTHZ-05",
};

const NO_SETTINGS = {
  differs: /-\s+"settings": Object \{[^]*\+\s+"settings": undefined,/,
  why: "The operator doesn't see the settings of an organization: they belong to its owner",
  where: 'contract-rules.md, part 2, "customers"',
};

const NO_WAY = {
  differs: /Expected: "(?:direct|server)"\nReceived: undefined/,
  why: "What is said of a call that is over leaves out which way it took",
  where: 'contract-rules.md, part 2, "calls"',
};

const conversations: OfFile = {
  "the owner creates a group, and its members hear of it": {
    differs: /400 VALIDATION_FAILED .*"memberUserIds"/,
    why: "The same person twice is an error of the app, not something to overlook",
    where: 'contract-rules.md, part 2, "conversations"',
  },
  "a group gets a picture that its organization sees": {
    ...SAVED_AGAIN,
    differs: /toEqual\(expected\)[^]*"type": "Buffer"/,
  },
};

const data: OfFile = {
  "a deleted organization is closed at once and its people are cut off": {
    differs: /resolved instead of rejected[^]*"suspended": true/,
    why: "The operator still finds a deleted customer for 30 days, because it can come back",
    where: 'contract-rules.md, part 2, "customers"',
  },
  "deleting an organization leaves the others as they are": {
    ...SAVED_AGAIN,
    differs:
      /toEqual\(expected\)[^]*"data": Array \[\n-\s+137,\n\+\s+82,\n\+\s+73,/,
  },
};

const files: OfFile = {
  "the first bytes of a file say what it is, not its name": {
    ...SAVED_AGAIN,
    differs: /-\s+"type": "image\/png",[^]*\+\s+"type": "image\/webp",/,
  },
  "a file is as large as the organization allows": {
    ...SAVED_AGAIN,
    differs: /Expected: 1048575\nReceived: \d+/,
  },
  "the members of a conversation get a file once it was sent, others never":
    HIDDEN_FILE,
  "somebody who left a group no longer gets its files": HIDDEN_FILE,
};

const live: OfFile = {
  "after connecting again, a device asks for what changed meanwhile": {
    differs: /the new version can't be asked by a time/,
    why: "Changes are asked for with a cursor of the server, for all conversations at once",
    where: "contract-rules.md, part 3, decision 2",
  },
};

const login: OfFile = {
  "an invited person sees the invitation before joining": {
    differs: /toContain\(expected\)[^]*Expected substring: "/,
    why: "The subject of the invitation doesn't name the organization",
    where: 'contract-rules.md, part 2, "organization-invitations"',
  },
  "registering through an invitation joins the organization, once": {
    differs: reason("not-found", "no-longer-valid"),
    why: "A link that was used says so",
    where: 'contract-rules.md, part 2, "organization-invitations"',
  },
  "an invitation that was cancelled can't be used": {
    differs: /-\s+"state": "cancelled",[^]*\+ Array \[\]/,
    why: "The list has only open invitations",
    where: 'contract-rules.md, part 2, "organization-invitations"',
  },
  "inviting again replaces the first invitation": {
    differs: /resolved instead of rejected[^]*"state": "cancelled"/,
    why: "Looking at a link that no longer works shows its state, not an error",
    where: 'contract-rules.md, part 2, "organization-invitations"',
  },
  "an admin invites members, but no owners": {
    differs: reason("not-allowed", "invalid"),
    why: "Nobody is invited as an owner: the contract has no such value",
    where: 'contract-rules.md, part 2, "organization-invitations"',
  },
  "somebody with an account joins a second organization and switches between them":
    ONE_CUSTOMER,
  "an account that exists can't be registered again, and another one can't accept for it":
    ONE_CUSTOMER,
};

const organization: OfFile = {
  "the owner changes a role, and an admin can't make an owner": {
    differs: reason("invalid", "not-found"),
    why: "Somebody who isn't a member is not found",
    where: 'contract-rules.md, part 2 ("doesn\'t exist")',
  },
  "a member leaves after confirming, the only owner can't": {
    differs: /the new version has no question before leaving/,
    why: "Leaving has no confirmation in the API: the apps ask",
    where: 'contract-rules.md, part 2, "members"',
  },
  "an admin signs a member out of every device": NO_COUNT,
  "signing everybody out keeps the one who does it": NO_COUNT,
  "a picture is shown to colleagues only, until it is removed": {
    ...SAVED_AGAIN,
    differs: /-\s+"type": "image\/png",[^]*\+\s+"type": "image\/webp",/,
  },
};

const messages: OfFile = {
  "receipts say how far a message came, and only go up": {
    differs: /^Error: heard no receipt;/,
    after: "await theirs.markRead(conversation, 0);",
    why: "A receipt that changes nothing isn't sent again",
    where: 'contract-rules.md, part 2, "messages"',
  },
};

const platform: OfFile = {
  "the operator sees a new organization, but nothing inside it": NO_SETTINGS,
  "the operator renames an organization and changes its upload limit":
    NO_SETTINGS,
  "a new owner gets an email to set a password, an old one gets the organization":
    {
      differs: /409 ACCOUNT_EXISTS/,
      why: "A new customer needs an owner without an account, because nobody belongs to two customers",
      where: "plan.md, question 4; contracts/errors.yaml, ACCOUNT_EXISTS",
    },
};

const directCalls: OfFile = {
  "a signed-in device learns how to reach the other side": {
    differs: /Expected: 3600\nReceived: undefined/,
    why: "The answer says until when it is valid, not for how long",
    where: 'contract-rules.md, part 1, "Endpoints"',
  },
  "a call between two people goes from one to the other": {
    differs: /-\s+"call": "",\n\s*\+\s+"call": "[\da-f-]{36}",/,
    why: "A call between two people has its ID from the start",
    where: "contract-rules.md, part 3, decision 12",
  },
  "only the callee answers a call, and only once": {
    differs: reason("no-such-call", "no-longer-valid"),
    why: "The caller sees the call, and hears that it doesn't ring for them. For everybody outside it doesn't exist",
    where: "contracts/errors.yaml, CALL_NOT_RINGING",
  },
  "a call that is hung up is logged with its length": NO_WAY,
  "a rejected call is logged as missed": NO_WAY,
  "there are no calls in channels, to groups from one device, or for outsiders":
    {
      differs: reason("invalid", "must-go-through-server"),
      why: "A group call can be made, and only then an offer is refused",
      where: "contract-rules.md, part 3, decision 12",
    },
};

const runningGroupCalls: OfFile = {
  "the media server says who is in the call, and repeats are ignored": {
    differs: /Expected: "already-known"\nReceived: "taken"/,
    why: "An event that comes again does nothing, and gets the same answer",
    where: "contracts/paths/calls.yaml, the events of the media server",
  },
  "only the host, group admins and organization admins in the call moderate": {
    differs: reason("not-allowed", "not-in-call"),
    why: "Who may moderate, but isn't in the call, hears that they have to join it first",
    where: "contracts/paths/calls.yaml, muteParticipant",
  },
  "a moderator ends the call for everybody": NO_WAY,
  "a call ends when the media server closes it": {
    differs: /-\s+"reason": "ended",\n\s*\+\s+"reason": "failed",/,
    why: "Nobody hung up: whoever was in the call lost it, and the app says so",
    where: "contracts/asyncapi.yaml, CallEndReason",
  },
};

const notifications: OfFile = {
  "nobody ends the subscription of somebody else": {
    differs: /refused \(not-found\)/,
    why: "It is ended by its ID, and the one of somebody else doesn't exist. The old version did nothing, without a word",
    where: 'contract-rules.md, part 1, "Endpoints"',
  },
  "a phone registers for push messages and unregisters": {
    differs: reason("invalid", "not-found"),
    why: "It is ended by its ID, so there is no token that could be too short",
    where: 'contract-rules.md, part 1, "Endpoints"',
  },
};

const recordings: OfFile = {
  "the owner plays and downloads a recording, and both are written down": {
    differs:
      /-\s+"owner",\n-\s+"owner",\n\s*\+\s+undefined,\n\s*\+\s+undefined,/,
    why: "Only owners reach a recording, so the list doesn't say as what",
    where: "ADR 0006",
  },
  "the owner finds a finished recording in the list": NO_WAY,
  "the list is filtered by conversation and person, and read in pages": {
    differs: /Expected: StringMatching \/[^]*\nReceived: "[\w-]+"/,
    why: "The next page has a cursor that says nothing, not a time",
    where: "contracts/openapi.yaml, the parameter Cursor",
  },
  "a call that only its host was in keeps its recording": {
    differs:
      /^Error: the recording after the call\n[^]*Expected: "ready"\nReceived: undefined/,
    why: "A call that nobody answered leaves no recording",
    where: 'contract-rules.md, part 2, "recordings"',
  },
};

/** By the name of the file, and then of the test. */
export const DECIDED: Readonly<Record<string, OfFile>> = {
  conversations,
  data,
  files,
  live,
  login,
  messages,
  organization,
  platform,
  "direct-calls": directCalls,
  "running-group-calls": runningGroupCalls,
  notifications,
  recordings,
};

/*
 * Other ways to the same thing. The tests pass with them, and what they compare is what the new version says.
 *
 * - There are plans now. The operator gives each customer of the tests room for everybody (plan.md, question 6).
 * - Entering the organization after the login is a request of the app (`docs/architecture.md`, "Logging in").
 * - Somebody who registers by an invitation logs in afterwards (the contract says so).
 * - The operator has a second step, and an address of their own (plan.md, question 9).
 * - The upload limit is a setting of the organization: its owner changes it, where the tests let the operator do it.
 * - The people of a conversation come from a second request (decision 4). A live message about it has none.
 * - Editing, deleting, asking who is online, joining and moderating a call go over HTTP (decision 5).
 * - A file is sent when its check is over (decision 8), so an upload waits for it.
 * - IDs are UUIDs. What a test makes up as an ID becomes always the same UUID, which nobody has.
 * - `ring` is two messages, `CALL_START` and `CALL_OFFER` (decision 12). When the offer is refused, the app leaves the call.
 * - `CALL_ENDED` always names the conversation. The tests compare it only where a moderator ended the call.
 * - Receipts, typing, routes, rejecting and hanging up have an answer now. The tests have no word for it: only a crash is
 *   passed on.
 * - Push registrations and recordings have IDs of their own (decision 13). The driver remembers them by address and call.
 * - A refusal to make a group, or to reach a recording, is `FORBIDDEN`. The driver knows from the request which it was.
 * - Leaving has no question in the API. The apps ask.
 * - A removed member is out with the request. The lists of their groups follow by a job, so removing somebody waits for it,
 *   and fails when it takes longer than ten seconds.
 */
