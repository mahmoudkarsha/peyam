import { readFileSync } from "node:fs";
import type { Permission } from "@peyam/authorization";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { Response } from "supertest";
import { parse } from "yaml";
import {
  readChangeCursor,
  writeChangeCursor,
} from "@/contexts/chat/shared/change-cursor.js";
import { NOT_BUILT_YET } from "./not-built-yet.js";
import type { Requests } from "../../support/requests.js";

const METHODS = ["get", "post", "put", "patch", "delete"] as const;
type Method = (typeof METHODS)[number];
/** An ID that nothing has. */
const NOTHING = "0192f4a1-0000-7000-8000-000000000001";

interface WrittenOperation {
  operationId: string;
  description: string;
  security?: Record<string, unknown>[];
}

/** What the description of an operation says that it needs: a permission, any login in an organization, any login, or none. */
export type Need = Permission | "organization" | "login" | "nothing";

/** One operation of the contract, as the tests call it. */
export interface Operation {
  readonly id: string;
  readonly method: Method;
  /** As the contract has it: `/v1/me/sessions/{sessionId}`. */
  readonly address: string;
  /** The names of what stands in the address, such as `sessionId`. */
  readonly places: readonly string[];
  /** What lets somebody in, such as `session`. Empty when everybody may call it. */
  readonly logins: readonly string[];
  /** Undefined when the description doesn't say it in one of the usual sentences. */
  readonly need: Need | undefined;
  /** For super admins, also when members have a permission of the same name. */
  readonly ofConsole: boolean;
}

const read = (name: string) =>
  parse(
    readFileSync(
      new URL(`../../../../../contracts/${name}`, import.meta.url),
      "utf8",
    ),
  ) as Record<string, unknown>;

/** Every operation of the contract that is built. */
export const operationsOfContract = (): Operation[] =>
  writtenOperations().filter(({ id }) => !NOT_BUILT_YET.has(id));

/** Every operation of the contract, built or not. */
export function writtenOperations(): Operation[] {
  const { paths, security } = read("openapi.yaml") as unknown as {
    paths: Record<string, { $ref: string }>;
    security: Record<string, unknown>[];
  };
  const files = new Map<string, Record<string, unknown>>();
  return Object.entries(paths).flatMap(([address, { $ref }]) => {
    // Every path is written in a file of its own: `paths/profile.yaml#/me`.
    const [file = "", key = ""] = $ref.split("#/");
    const content = files.get(file) ?? read(file);
    files.set(file, content);
    const item = content[key] as Partial<Record<Method, WrittenOperation>>;
    return METHODS.flatMap((method) => {
      const written = item[method];
      return written === undefined
        ? []
        : [toOperation(method, address, { security, ...written })];
    });
  });
}

function toOperation(
  method: Method,
  address: string,
  written: WrittenOperation,
): Operation {
  return {
    id: written.operationId,
    method,
    address,
    places: [...address.matchAll(/\{(\w+)\}/g)].map(([, name = ""]) => name),
    logins: (written.security ?? []).flatMap(Object.keys),
    need: needIn(written.description),
    ofConsole: address.startsWith("/v1/operations/"),
  };
}

function needIn(description: string): Need | undefined {
  const permission = /Needs `(\w+:\w+)`/.exec(description)?.[1];
  if (permission !== undefined) return permission as Permission;
  if (description.includes("Needs a login in an organization only"))
    return "organization";
  if (description.includes("Needs a login only")) return "login";
  return description.includes("Needs no login") ? "nothing" : undefined;
}

/** What a list needs to answer at all. */
const QUERIES: Readonly<Partial<Record<string, string>>> = {
  listMemberProfiles: "?handle=nobody",
  listPresences: `?userId=${NOTHING}`,
};

/** What a change needs in its address. */
const WITH_CHANGES: Readonly<Partial<Record<string, string>>> = {
  deleteCustomer: "?name=Nobody",
};

/** What an operation needs to look for the thing at all: with an empty body it only says what is missing. */
const BODIES: Readonly<Partial<Record<string, object>>> = {
  createConversation: { type: "GROUP", name: "New", memberUserIds: [] },
  addConversationMembers: { userIds: [NOTHING] },
  updateConversationMember: { role: "MEMBER" },
  sendMessage: { clientMessageId: NOTHING, type: "LIKE" },
  updateMessage: { text: "New" },
  muteParticipant: { userId: NOTHING, source: "MICROPHONE" },
  createRecordingLink: { use: "PLAY" },
};

/** What a list needs that only a person knows: for the changes, a cursor of this database from before everything. */
async function queryOf(who: Requests, id: string): Promise<string> {
  if (id !== "listChanges") return QUERIES[id] ?? "";
  const list = await who.get("/v1/conversations");
  const { changesCursor } = list.body as { changesCursor?: string };
  // Whoever gets no list gets no changes either, whatever they ask with.
  if (changesCursor === undefined) return "?cursor=none";
  const since = { xmin: 3n, xmax: 3n, inProgress: [] };
  const cursor = { ...readChangeCursor(changesCursor), since };
  return `?cursor=${writeChangeCursor(cursor)}`;
}

/** Calls an operation with these IDs in its address. What isn't given gets an ID that nothing has. */
export async function call(
  who: Requests,
  { id, method, address }: Operation,
  ids: Readonly<Record<string, string>> = {},
): Promise<Response> {
  const whole = address.replaceAll(
    /\{(\w+)\}/g,
    (_, name: string) => ids[name] ?? NOTHING,
  );
  return method === "get"
    ? who.get(`${whole}${await queryOf(who, id)}`)
    : who[method](`${whole}${WITH_CHANGES[id] ?? ""}`, BODIES[id] ?? {});
}

/** `get /v1/me/sessions/{}`: the same for the contract and for a route, whatever the place in the address is called. */
export const formOf = (method: string, address: string): string =>
  `${method} ${address.replaceAll(/\{\w+\}|:\w+/g, "{}")}`;

/** Every route of the app, in the form of {@link formOf}. The health checks aren't in the contract, and `{*all}` is a middleware. */
export function routesOf(app: NestExpressApplication): Set<string> {
  const { stack } = (
    app.getHttpAdapter().getInstance() as unknown as {
      router: {
        stack: { route?: { path: string; methods: Record<string, boolean> } }[];
      };
    }
  ).router;
  return new Set(
    stack.flatMap(({ route }) =>
      route === undefined || /^\/health\/|\{\*/.test(route.path)
        ? []
        : Object.keys(route.methods).map((method) =>
            formOf(method, route.path),
          ),
    ),
  );
}
