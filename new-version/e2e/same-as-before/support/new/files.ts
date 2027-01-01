// What a signed-in person of the new version does with files: the storage sends them, by a link that the API gives.
import { setTimeout as sleep } from "node:timers/promises";
import { Refused } from "../world.ts";
import type * as W from "../world.ts";
import { profilesOf } from "./account.ts";
import { ask, type Session } from "./http.ts";
import { idOf, refusal, type Words } from "./refusals.ts";
import * as shape from "./shapes.ts";

/** The virus check takes moments. */
const PATIENCE = 20_000;

interface NewFile {
  id: string;
  name: string;
  contentType: string;
  sizeBytes: number;
  status: "PENDING" | "READY" | "REJECTED";
  rejectReason?: "MISSING" | "WRONG_TYPE" | "UNREADABLE" | "VIRUS";
  /** Only for what may be opened in the page. */
  viewUrl?: string;
  downloadUrl?: string;
}

const PURPOSES = {
  message: "MESSAGE",
  picture: "MEMBER_PICTURE",
  "group-picture": "CONVERSATION_PICTURE",
} as const;

/** Where a picture is wanted, a file of another type isn't an image. */
const PICTURES: Words = { FILE_TYPE_NOT_SUPPORTED: "not-an-image" };

/** What one does with files. */
export function filesOf(session: Session) {
  return {
    upload: async (
      name: string,
      content: Buffer,
      as: keyof typeof PURPOSES = "message",
    ) => {
      const words = as === "message" ? {} : PICTURES;
      const made = await session.upload<NewFile>(
        "/v1/files",
        { purpose: PURPOSES[as] },
        { name, content },
        words,
      );
      return shape.file(await checked(session, made, words));
    },
    download: async (id: string, range?: [number, number]) => {
      const found = await session.call<NewFile>("GET", `/v1/files/${idOf(id)}`);
      return fetched(found.viewUrl ?? found.downloadUrl ?? "", range);
    },
    pictureOf: async (person: string) => {
      const [found] = await profilesOf(session, [person]);
      const { pictureFileId } = found ?? {};
      if (pictureFileId === undefined)
        throw new Refused("not-found", "200 nobody, or nobody with a picture");
      const path = `/v1/files/${pictureFileId}/content`;
      const answer = await session.raw("GET", path);
      if (answer.status !== 302)
        throw refusal(
          answer.status,
          JSON.parse(answer.body.toString("utf8")) as unknown,
        );
      return fetched(String(answer.headers["location"]));
    },
  };
}

/** Waits for the virus check, as the app does before it sends a file (`contract-rules.md`, decision 8). */
async function checked(
  session: Session,
  made: NewFile,
  words: Words,
): Promise<NewFile> {
  const deadline = Date.now() + PATIENCE;
  let found = made;
  while (found.status === "PENDING" && Date.now() < deadline) {
    await sleep(100);
    found = await session.call<NewFile>("GET", `/v1/files/${made.id}`);
  }
  if (found.status === "READY") return found;
  if (
    found.rejectReason === "WRONG_TYPE" ||
    found.rejectReason === "UNREADABLE"
  )
    throw refusal(422, { code: "FILE_TYPE_NOT_SUPPORTED" }, words);
  throw new Error(
    `the file is ${found.status}, ${found.rejectReason ?? "without a reason"}`,
  );
}

/** What the storage sends for a link. It knows nothing of the person: the link is the proof. */
export async function fetched(
  url: string,
  range?: [number, number],
): Promise<W.Download> {
  const headers: Record<string, string> = range
    ? { range: `bytes=${String(range[0])}-${String(range[1])}` }
    : {};
  const answer = await ask("GET", url, { headers });
  if (answer.status >= 300)
    throw new Error(
      `the storage refused the link: ${String(answer.status)} ${answer.body.toString("utf8").slice(0, 300)}`,
    );
  return {
    status: answer.status === 206 ? "part" : "whole",
    type: String(answer.headers["content-type"]),
    bytes: answer.body,
    as: String(answer.headers["content-disposition"]).startsWith("attachment")
      ? "saved"
      : "shown",
  };
}
