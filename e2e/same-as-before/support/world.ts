/**
 * The language of the tests: who can do what. It knows nothing about addresses or field names. One driver for each
 * version translates it (ADR 0001). The driver is chosen in `fixtures.ts`.
 *
 * Everything that is refused throws a {@link Refused}.
 */
import type * as A from "./answers.ts";

export * from "./answers.ts";

/** The version said no. */
export class Refused extends Error {
  readonly why: A.Why;
  /** With `call-running`: the call to join instead. */
  readonly call: string | undefined;

  constructor(why: A.Why, detail: string, call?: string) {
    super(`refused (${why}): ${detail}`);
    this.why = why;
    this.call = call;
  }
}

/** What the person who writes a message decides. */
export interface Draft {
  kind?: Exclude<A.MessageKind, "system" | "call">;
  text?: string;
  file?: string;
  replyTo?: string;
  /** The ID of the app, when the test sends the same message twice. */
  key?: string;
}

/** A device that is connected, and hears what happens. */
export interface Device {
  /** The next thing of this kind that fits, also one that arrived already. */
  hears: <T extends A.Heard["type"]>(
    type: T,
    fits?: (heard: A.HeardOf<T>) => boolean,
  ) => Promise<A.HeardOf<T>>;
  /** Fails when something of this kind that fits arrives within the time, or arrived and wasn't taken. */
  hearsNothing: <T extends A.Heard["type"]>(
    type: T,
    fits?: (heard: A.HeardOf<T>) => boolean,
  ) => Promise<void>;
  /** Forgets everything that arrived until now. */
  forget: () => void;
  /** Waits until the version closes the connection. */
  isCutOff: () => Promise<void>;
  disconnect: () => Promise<void>;

  send: (conversation: string, draft: Draft) => Promise<A.Message>;
  edit: (message: string, text: string) => Promise<void>;
  delete: (message: string) => Promise<void>;
  markDelivered: (conversation: string, number: number) => Promise<void>;
  markRead: (conversation: string, number: number) => Promise<void>;
  typing: (conversation: string, typing: boolean) => Promise<void>;
  nudge: (conversation: string) => Promise<void>;
  whoIsOnline: (
    people: string[],
  ) => Promise<{ person: string; online: boolean; lastSeen: A.Time | null }[]>;

  /** Presses "call": the version says which way the call takes. */
  call: (conversation: string, video: boolean) => Promise<A.Joined>;
  /** Rings the other person of a direct conversation, from one device to the other. */
  ring: (
    conversation: string,
    call: { video: boolean; offer: string },
  ) => Promise<string>;
  answer: (call: string, answer: string) => Promise<void>;
  sendRoute: (call: string, route: string) => Promise<void>;
  reject: (call: string) => Promise<void>;
  hangUp: (call: string) => Promise<void>;
  join: (call: string) => Promise<A.Joined>;
  shareScreen: (call: string, sharing: boolean) => Promise<void>;
  mute: (
    call: string,
    person: string,
    what: "microphone" | "camera" | "screen",
  ) => Promise<void>;
  removeFromCall: (call: string, person: string) => Promise<void>;
  endForAll: (call: string) => Promise<void>;
}

/** Somebody who is signed in, on one device. */
export interface Person {
  /** The ID of the person. */
  id: string;
  name: string;
  email: string;
  password: string;
  /** The organization that they were made for. */
  organization: string;

  /** Connects this device for live messages. */
  connect: () => Promise<Device>;
  me: () => Promise<A.Me>;
  signOut: () => Promise<void>;
  setLanguage: (language: A.Language) => Promise<void>;
  rename: (name: string) => Promise<void>;
  describeMyself: (bio: string) => Promise<A.Profile>;
  setPicture: (file: string) => Promise<string>;
  removePicture: () => Promise<void>;
  pictureOf: (person: string) => Promise<A.Download>;
  switchTo: (organization: string) => Promise<void>;
  leave: (confirmed?: boolean) => Promise<void>;
  readRecordingNotice: (changedAt: A.Time) => Promise<A.RecordingNotice | null>;

  invite: (email: string, role?: A.Role) => Promise<void>;
  invitations: () => Promise<A.SentInvitation[]>;
  cancelInvitation: (invitation: string) => Promise<void>;
  accept: (invitationLink: string) => Promise<void>;

  findByHandle: (handle: string) => Promise<A.Profile>;
  profilesOf: (people: string[]) => Promise<A.Profile[]>;
  members: () => Promise<A.DirectoryEntry[]>;
  changeMember: (
    person: string,
    change: { handle?: string; role?: A.Role; canCreateGroups?: boolean },
  ) => Promise<A.Profile>;
  removeMember: (person: string) => Promise<void>;
  signOutMember: (person: string) => Promise<number>;
  signOutEverybody: () => Promise<number>;
  settings: () => Promise<A.Settings>;
  changeSettings: (
    change: Partial<Omit<A.Settings, "recordCallsChangedAt">>,
  ) => Promise<A.Settings>;
  statistics: () => Promise<{
    members: number;
    online: number;
    conversations: number;
    messagesToday: number;
  }>;
  exportData: () => Promise<A.Export>;

  conversations: () => Promise<A.Conversation[]>;
  conversation: (id: string) => Promise<A.Conversation>;
  writeTo: (person: string) => Promise<A.Conversation>;
  createGroup: (
    name: string,
    people: string[],
    kind?: "group" | "channel",
  ) => Promise<A.Conversation>;
  changeConversation: (
    id: string,
    change: { name?: string; picture?: string | null },
  ) => Promise<A.Conversation>;
  deleteConversation: (id: string) => Promise<void>;
  addPeople: (
    conversation: string,
    people: string[],
  ) => Promise<A.Conversation>;
  removeFromConversation: (
    conversation: string,
    person: string,
  ) => Promise<void>;
  setConversationRole: (
    conversation: string,
    person: string,
    role: "admin" | "member",
  ) => Promise<A.Conversation>;
  messages: (
    conversation: string,
    page?: { before?: number; changedSince?: A.Time; limit?: number },
  ) => Promise<A.Message[]>;

  upload: (
    name: string,
    content: Buffer,
    as?: "message" | "picture" | "group-picture",
  ) => Promise<A.FileInfo>;
  download: (file: string, range?: [number, number]) => Promise<A.Download>;

  pushSettings: () => Promise<{
    browser: { enabled: boolean; key: string | null };
    phone: { enabled: boolean };
  }>;
  /** Lets this browser receive push messages at the receiver. */
  subscribeBrowser: (receiver: PushReceiver) => Promise<void>;
  unsubscribeBrowser: (receiver: PushReceiver) => Promise<void>;
  registerPhone: (token: string, system: "android" | "ios") => Promise<void>;
  unregisterPhone: (token: string) => Promise<void>;

  network: () => Promise<A.Network>;
  ringingCall: () => Promise<A.RingingCall | null>;
  runningCalls: () => Promise<A.RunningCall[]>;
  /** Joins a call without a live connection, as a phone that a push message woke. */
  joinCall: (call: string) => Promise<A.Joined>;
  muteInCall: (
    call: string,
    person: string,
    what: "microphone" | "camera" | "screen",
  ) => Promise<void>;
  removeFromCall: (call: string, person: string) => Promise<void>;
  endCallForAll: (call: string) => Promise<void>;

  recordings: (filter?: {
    conversation?: string;
    person?: string;
    before?: A.Time;
    limit?: number;
  }) => Promise<{ items: A.Recording[]; more: A.Time | null }>;
  play: (
    call: string,
    how?: { range?: [number, number]; save?: boolean },
  ) => Promise<A.Download>;
  deleteRecording: (call: string) => Promise<void>;
  recordingLog: (call?: string) => Promise<A.RecordingAccess[]>;
}

/** Us: the people who run the platform. */
export interface Operator {
  me: () => Promise<A.Me>;
  customers: () => Promise<A.Customer[]>;
  customer: (organization: string) => Promise<A.Customer>;
  createCustomer: (customer: {
    name: string;
    slug: string;
    ownerEmail: string;
    ownerName: string;
  }) => Promise<A.Customer>;
  changeCustomer: (
    organization: string,
    change: { name?: string; suspended?: boolean; maxUploadMB?: number },
  ) => Promise<A.Customer>;
  deleteCustomer: (organization: string) => Promise<void>;
  statistics: () => Promise<{
    organizations: number;
    people: number;
    online: number;
    messagesToday: number;
  }>;
  accounts: (email: string) => Promise<A.Account[]>;
  block: (person: string) => Promise<void>;
  unblock: (person: string) => Promise<void>;
  signOutPerson: (person: string) => Promise<void>;
}

/** A browser's push service, on this computer. */
export interface PushReceiver {
  next: () => Promise<A.PushMessage>;
  /** Fails when a message arrives within the time. */
  nothing: () => Promise<void>;
  close: () => Promise<void>;
}

/** The media server and its recorder, as the tests play them: there is no real media. */
export interface MediaServer {
  says: (
    call: A.Media,
    what:
      | { joined: string }
      | { left: string }
      | { startedScreen: string }
      | { stoppedScreen: string }
      | { startedMicrophone: string }
      | { closed: true },
    how?: {
      badSignature?: boolean;
      twice?: boolean;
      otherOrganization?: string;
    },
  ) => Promise<"taken" | "already-known">;
  /** The recorder puts a video where it was told to, and reports that it is done. */
  recorded: (
    call: A.Media,
    video: { content: Buffer; seconds: number },
  ) => Promise<void>;
}

/** Everything that a test starts from. */
export interface World {
  operator: () => Promise<Operator>;
  /** What the operator does, asked by somebody else: for what must be refused. */
  operatorAs: (person: Person) => Operator;
  /** Somebody who isn't signed in. */
  stranger: () => Stranger;
  /** A new organization with its owner, who chose a password and signed in. */
  organization: (
    name?: string,
  ) => Promise<{ id: string; name: string; slug: string; owner: Person }>;
  /** A new member: invited, registered and signed in. */
  member: (owner: Person, role?: "admin" | "member") => Promise<Person>;
  /** The same person on a second device. A phone proves who it is in another way than a browser. */
  signIn: (person: Person, device?: "browser" | "phone") => Promise<Person>;
  /** The newest email with a link of this kind, after the moment `since`. */
  email: (
    to: string,
    about: { link?: "invitation" | "password"; word?: string; since?: number },
  ) => Promise<A.Email>;
  mediaServer: MediaServer;
  pushReceiver: () => Promise<PushReceiver>;
  /** Days pass for one recording, and the job that deletes old recordings runs. */
  daysPassFor: (call: string, days: number) => Promise<void>;
  /** Closes connections and receivers that the test opened. */
  close: () => Promise<void>;
}

/** Somebody who isn't signed in. */
export interface Stranger {
  me: () => Promise<A.Me>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  askForNewPassword: (email: string) => Promise<void>;
  choosePassword: (secret: string, password: string) => Promise<void>;
  lookAtInvitation: (link: string) => Promise<A.Invitation>;
  register: (link: string, name: string, password: string) => Promise<void>;
  connect: () => Promise<void>;
  /** The health of the version: it runs, and it reaches what it needs. */
  health: () => Promise<{ live: boolean; ready: boolean }>;
}
