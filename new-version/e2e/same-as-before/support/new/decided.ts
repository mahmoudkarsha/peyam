// What was decided to be different in the new version. Only these tests may fail on it, and only with the error that is
// written here. With another error they fail as always, and they fail too when they pass: then the entry has to go.
//
// A test ends at its first difference. What it compares after that isn't compared for the new version.

/** One decided difference. */
export interface Decided {
  /** What the error must say. */
  differs: RegExp;
  why: string;
  /** Where it was decided. */
  where: string;
  /** Written from the contract, before the new version had this part. The first run shows whether it is right. */
  notRunYet?: true;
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

const conversations: OfFile = {
  "the owner creates a group, and its members hear of it": {
    differs: /400 VALIDATION_FAILED .*"memberUserIds"/,
    why: "The same person twice is an error of the app, not something to overlook",
    where: "contracts/schemas/conversations.yaml, `uniqueItems`",
  },
  "a group gets a picture that its organization sees": {
    ...SAVED_AGAIN,
    differs: /toEqual\(expected\)[^]*"type": "Buffer"/,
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
  "registering through an invitation joins the organization, once": {
    differs: reason("not-found", "no-longer-valid"),
    why: "A link that was used says so",
    where: "contracts/errors.yaml, ORGANIZATION_INVITATION_NOT_PENDING",
  },
  "an invitation that was cancelled can't be used": {
    differs: /-\s+"state": "cancelled",[^]*\+ Array \[\]/,
    why: "The list has only open invitations",
    where: "contracts/paths/organization-invitations.yaml, the list and revoke",
  },
  "inviting again replaces the first invitation": {
    differs: /resolved instead of rejected[^]*"state": "cancelled"/,
    why: "Looking at a link that no longer works shows its state, not an error",
    where: "contracts/paths/organization-invitations.yaml, inspect",
  },
  "an admin invites members, but no owners": {
    differs: reason("not-allowed", "invalid"),
    why: "Nobody is invited as an owner: the contract has no such value",
    where: "contracts/schemas/organization-invitations.yaml, InvitedRole",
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
  "an admin signs a member out of every device": NO_COUNT,
  "signing everybody out keeps the one who does it": NO_COUNT,
  "a picture is shown to colleagues only, until it is removed": {
    ...SAVED_AGAIN,
    differs: /-\s+"type": "image\/png",[^]*\+\s+"type": "image\/webp",/,
  },
};

const platform: OfFile = {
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
    notRunYet: true,
  },
  "a call between two people goes from one to the other": {
    differs: /-\s+"call": "",\n\s*\+\s+"call": "[\da-f-]{36}",/,
    why: "A call between two people has its ID from the start",
    where: "contract-rules.md, part 3, decision 12",
    notRunYet: true,
  },
  "there are no calls in channels, to groups from one device, or for outsiders":
    {
      differs: reason("invalid", "must-go-through-server"),
      why: "A group call can be made, and only then an offer is refused",
      where: "contract-rules.md, part 3, decision 12",
      notRunYet: true,
    },
};

const groupCalls: OfFile = {
  "the media server says who is in the call, and repeats are ignored": {
    differs: /Expected: "already-known"\nReceived: "taken"/,
    why: "An event that comes again does nothing, and gets the same answer",
    where: "contracts/paths/calls.yaml, the events of the media server",
    notRunYet: true,
  },
};

const notifications: OfFile = {
  "nobody ends the subscription of somebody else": {
    differs: /refused \(not-found\)/,
    why: "It is ended by its ID, and the one of somebody else doesn't exist. The old version did nothing, without a word",
    where: 'contract-rules.md, part 1, "Endpoints"',
    notRunYet: true,
  },
  "a phone registers for push messages and unregisters": {
    differs: reason("invalid", "not-found"),
    why: "It is ended by its ID, so there is no token that could be too short",
    where: 'contract-rules.md, part 1, "Endpoints"',
    notRunYet: true,
  },
};

const recordings: OfFile = {
  "the owner plays and downloads a recording, and both are written down": {
    differs: /-\s+"as": "owner",[^]*\+\s+"as": undefined,/,
    why: "Only owners reach a recording, so the list doesn't say as what",
    where: "ADR 0006",
    notRunYet: true,
  },
};

/** By the name of the file, and then of the test. */
export const DECIDED: Readonly<Record<string, OfFile>> = {
  conversations,
  files,
  live,
  login,
  organization,
  platform,
  "direct-calls": directCalls,
  "group-calls": groupCalls,
  notifications,
  recordings,
};

/*
 * Other ways to the same thing. The tests pass with them, and what they compare is what the new version says.
 *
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
 */
